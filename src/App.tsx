import { useCallback, useState } from 'react'
import {
  buildHForModel,
  formatScalar,
  formatVec2,
  type NepvModelKind,
  type Vec2,
  runNepvIterations,
  stepMetricsForHistory,
} from './lib/nepv'
import { MovementGraph } from './components/MovementGraph'
import { UnitCircleView } from './components/UnitCircleView'
import './App.css'

/** Matches the earlier default [0.6, 0.8] (already unit). */
const DEFAULT_ANGLE_DEG = (Math.atan2(0.8, 0.6) * 180) / Math.PI

const ITER_DEFAULT = 12
const ITER_MAX = 30
const LANDSCAPE_SAMPLES = 72
const CONVERGED_CHANGE_EPS = 1e-4
const CONVERGED_RESIDUAL_EPS = 1e-6
const CYCLE_EPS = 1e-3

type DirectionClass = '+x' | '-x' | '+y' | '-y' | 'other'
type CycleInfo = Readonly<{ period: number; error: number }> | null

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n))
}

function angleDegToUnitVec(deg: number): [number, number] {
  const rad = (deg * Math.PI) / 180
  return [Math.cos(rad), Math.sin(rad)]
}

function parseFinite(n: number, fallback: number): number {
  return Number.isFinite(n) ? n : fallback
}

function fmtMatrix(n: number): string {
  if (!Number.isFinite(n)) {
    return 'NaN'
  }
  return n.toFixed(4)
}

function classifyDirection(v: readonly [number, number]): DirectionClass {
  const [x, y] = v
  const ax = Math.abs(x)
  const ay = Math.abs(y)
  const axisThreshold = 0.94

  if (ax >= axisThreshold && ax >= ay) {
    return x >= 0 ? '+x' : '-x'
  }
  if (ay >= axisThreshold && ay > ax) {
    return y >= 0 ? '+y' : '-y'
  }
  return 'other'
}

function directionLabel(direction: DirectionClass): string {
  switch (direction) {
    case '+x':
      return '+x axis'
    case '-x':
      return '-x axis'
    case '+y':
      return '+y axis'
    case '-y':
      return '-y axis'
    case 'other':
      return 'between axes'
  }
}

function movementGenerallyDecreases(changes: readonly number[]): boolean {
  const values = changes.slice(1)
  if (values.length < 3) {
    return false
  }
  let decreasingPairs = 0
  for (let i = 1; i < values.length; i++) {
    if (values[i] <= values[i - 1]) {
      decreasingPairs += 1
    }
  }
  return decreasingPairs / (values.length - 1) >= 0.7
}

function formatRatio(n: number): string {
  if (!Number.isFinite(n)) {
    return 'n/a'
  }
  if (n < 0.001) {
    return '<0.1%'
  }
  return `${(n * 100).toFixed(1)}%`
}

function residualBand(residual: number): string {
  if (residual < CONVERGED_RESIDUAL_EPS) {
    return 'tiny'
  }
  if (residual < 1e-3) {
    return 'small'
  }
  return 'noticeable'
}

function movementBand(change: number): string {
  if (change < CONVERGED_CHANGE_EPS) {
    return 'almost stopped'
  }
  if (change < 1e-2) {
    return 'still shrinking'
  }
  return 'still moving'
}

function vecDistance(a: Vec2, b: Vec2): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1])
}

function detectRecentCycle(history: readonly Vec2[]): CycleInfo {
  const n = history.length
  if (n < 6) {
    return null
  }

  const maxPeriod = Math.min(6, Math.floor((n - 1) / 2))
  for (let period = 2; period <= maxPeriod; period++) {
    let worst = 0
    for (let i = 0; i < period; i++) {
      const recent = history[n - 1 - i]
      const previous = history[n - 1 - i - period]
      worst = Math.max(worst, vecDistance(recent, previous))
    }
    if (worst < CYCLE_EPS) {
      return { period, error: worst }
    }
  }

  return null
}

export default function App() {
  const [model, setModel] = useState<NepvModelKind>('simple')
  const [alpha, setAlpha] = useState(0.5)
  const [beta, setBeta] = useState(0.35)
  const [twist, setTwist] = useState(0.55)
  const [angleDeg, setAngleDeg] = useState(DEFAULT_ANGLE_DEG)
  const [iterations, setIterations] = useState(ITER_DEFAULT)

  const iterationsInt = clamp(Math.round(iterations), 1, ITER_MAX)
  const v0 = angleDegToUnitVec(angleDeg)
  const twistForEngine = model === 'twisted' ? twist : 0

  const history = runNepvIterations({
    model,
    alpha,
    beta,
    twist: twistForEngine,
    v0,
    iterations: iterationsInt,
  })
  const stepMetrics = stepMetricsForHistory(history, {
    model,
    alpha,
    beta,
    twist: twistForEngine,
  })
  const changes = stepMetrics.map((m) => m.change)
  const finalVector = history[history.length - 1]
  const finalMetrics = stepMetrics[stepMetrics.length - 1]
  const finalDirection = classifyDirection(finalVector)
  const axisLike = finalDirection !== 'other'
  const appearsConvergent =
    finalMetrics.change < CONVERGED_CHANGE_EPS &&
    finalMetrics.residual < CONVERGED_RESIDUAL_EPS
  const generallyDecreases = movementGenerallyDecreases(changes)
  const cycleInfo = appearsConvergent ? null : detectRecentCycle(history)
  const appearsCyclic = cycleInfo !== null
  const firstMove = changes[1] ?? 0
  const movementRatio = firstMove > 0 ? finalMetrics.change / firstMove : 0
  const residualQuality = residualBand(finalMetrics.residual)
  const movementQuality = appearsCyclic
    ? `cycling with period ${cycleInfo.period}`
    : movementBand(finalMetrics.change)
  const reportStatus = appearsConvergent
    ? 'appears self-consistent'
    : appearsCyclic
      ? `appears cyclic (period ${cycleInfo.period})`
      : generallyDecreases
      ? 'appears to be settling'
      : 'does not clearly settle'
  const reportEvidence = appearsConvergent
    ? 'Both checks agree: the final movement is very small and the residual is tiny.'
    : appearsCyclic
      ? `The recent vectors repeat within about ${formatScalar(cycleInfo.error)}, so the SCF loop is returning to earlier directions instead of approaching one fixed direction.`
    : generallyDecreases
      ? `The movement has shrunk to ${formatRatio(movementRatio)} of the first move, but one convergence check is still not tight enough.`
      : 'The last steps do not show a strong enough settling pattern yet.'
  const reportDirection = axisLike
    ? `The final vector is close to the ${directionLabel(finalDirection)}.`
    : 'The final vector is not close to a main axis, so it lands between the simple direction labels.'
  const reportNextStep = appearsConvergent
    ? 'Try changing the starting angle or switching models to see whether the same self-consistent direction appears.'
    : appearsCyclic
      ? 'This means the toy SCF map is bouncing among several stable directions; try changing the starting angle, twist, α, or β to break the cycle.'
    : generallyDecreases
      ? 'Try a few more iterations and watch whether final movement keeps shrinking.'
      : 'Try a different starting angle or softer parameters to see whether the SCF loop settles more clearly.'

  const landscape = Array.from({ length: LANDSCAPE_SAMPLES }, (_, i) => {
    const deg = (i * 360) / LANDSCAPE_SAMPLES
    const run = runNepvIterations({
      model,
      alpha,
      beta,
      twist: twistForEngine,
      v0: angleDegToUnitVec(deg),
      iterations: iterationsInt,
    })
    const final = run[run.length - 1]
    return { deg, direction: classifyDirection(final) }
  })

  const insightInterpretation = `${reportEvidence} ${reportDirection}`

  const lastIdx = history.length - 1
  const [matrixStep, setMatrixStep] = useState<number | null>(null)

  const activeMatrixStep =
    matrixStep === null ? lastIdx : clamp(matrixStep, 0, lastIdx)
  const vForMatrix = history[activeMatrixStep]
  const Hlive = buildHForModel(model, vForMatrix, alpha, beta, twistForEngine)

  const bumpMatrixReset = () => setMatrixStep(null)

  const setInitialAngle = useCallback((deg: number) => {
    setAngleDeg(deg)
    bumpMatrixReset()
  }, [])

  return (
    <main className="nepv-app">
      <header className="nepv-hero">
        <h1 className="nepv-title">NEPv Explorer</h1>
        <p className="nepv-subtitle">
          Watch how a vector changes the matrix that updates it.
        </p>
      </header>

      <aside className="nepv-card nepv-card--analogy" aria-labelledby="nepv-analogy-title">
        <h2 id="nepv-analogy-title" className="nepv-analogy-title">
          What is NEPv?
        </h2>
        <p className="nepv-analogy-text">
          <span className="nepv-dterm">NEPv</span> means a nonlinear eigenvalue
          problem where the matrix depends on the vector you are trying to find.
          In this explorer, your current direction{' '}
          <span className="nepv-dterm">v</span> creates a matrix{' '}
          <span className="nepv-dterm">H(v)</span>, and that matrix suggests the
          next direction.
        </p>
        <p className="nepv-analogy-text">
          A good way to picture it: the vector is like pointing somewhere on a
          map, but the map redraws itself based on where you pointed. The{' '}
          <span className="nepv-dterm">SCF iteration</span> repeats this loop:
          guess a direction, build its matrix, follow the matrix’s favorite
          direction. If the dots stop moving, the direction and the matrix have
          started to agree.
        </p>
      </aside>

      <section className="nepv-card nepv-card--howread" aria-labelledby="nepv-howread-title">
        <h2 id="nepv-howread-title" className="nepv-card-title">
          How to read this demo
        </h2>
        <ol className="nepv-howread-list">
          <li>Drag the purple start point or change the initial angle.</li>
          <li>
            The app builds <span className="nepv-dterm">H(v)</span>, the matrix
            created by that vector.
          </li>
          <li>The next dot is the dominant eigenvector of that matrix.</li>
          <li>
            If the movement graph shrinks and residual is tiny, the run appears
            self-consistent.
          </li>
        </ol>
      </section>

      <section className="nepv-workbench" aria-label="Interactive demo">
        <div className="nepv-workbench-viz">
          <nav className="nepv-pipeline" aria-label="SCF iteration loop">
            <ol className="nepv-pipeline-list">
              <li className="nepv-pipeline-item">
                <span className="nepv-pipeline-label">guess</span>{' '}
                <span className="nepv-pipeline-em">v</span>
              </li>
              <li className="nepv-pipeline-arrow" aria-hidden="true">
                →
              </li>
              <li className="nepv-pipeline-item">
                <span className="nepv-pipeline-label">build</span>{' '}
                <span className="nepv-pipeline-em">H(v)</span>
              </li>
              <li className="nepv-pipeline-arrow" aria-hidden="true">
                →
              </li>
              <li className="nepv-pipeline-item">
                <span className="nepv-pipeline-label">solve</span>{' '}
                <span className="nepv-pipeline-em">eigenvector</span>
              </li>
              <li className="nepv-pipeline-arrow" aria-hidden="true">
                →
              </li>
              <li className="nepv-pipeline-item">
                <span className="nepv-pipeline-label">update</span>{' '}
                <span className="nepv-pipeline-em">v</span>
              </li>
            </ol>
          </nav>

          <div className="nepv-circle-panel">
            <UnitCircleView
              history={history}
              variant="hero"
              initialAngleDeg={angleDeg}
              onInitialAngleChange={setInitialAngle}
            />
          </div>

          <article
            className="nepv-card nepv-card--movement"
            aria-labelledby="nepv-movement-title"
          >
            <h2 id="nepv-movement-title" className="nepv-card-title">
              Movement graph
            </h2>
            <MovementGraph changes={changes} />
          </article>

          <article
            className="nepv-card nepv-card--landscape nepv-card--secondary"
            aria-labelledby="nepv-landscape-heading"
          >
            <header className="nepv-card-header">
              <h2 id="nepv-landscape-heading" className="nepv-card-title">
                Starting angle landscape
              </h2>
              <p className="nepv-card-lead">
                This shows how different starting guesses can lead to different
                final self-consistent directions.
              </p>
            </header>
            <div className="nepv-card-body">
              <p className="nepv-landscape-explain">
                Each small segment is one possible starting angle. The color shows
                where that starting guess ends after the SCF loop.
              </p>
              <p className="nepv-landscape-example">
                For example, if a segment is green (+y), that starting guess
                eventually moves toward the upward direction.
              </p>
              <div
                className="nepv-landscape-strip"
                role="img"
                aria-label="72 starting angles classified by final direction"
              >
                {landscape.map((sample) => (
                  <span
                    key={sample.deg}
                    className={`nepv-landscape-cell nepv-landscape-cell--${sample.direction.replace('+', 'pos').replace('-', 'neg')}`}
                    title={`${sample.deg.toFixed(0)}° → ${sample.direction}`}
                  />
                ))}
              </div>
              <div className="nepv-landscape-axis" aria-hidden="true">
                <span>0°</span>
                <span>90°</span>
                <span>180°</span>
                <span>270°</span>
                <span>360°</span>
              </div>
              <div className="nepv-landscape-key" aria-label="Direction color key">
                {(['+x', '-x', '+y', '-y', 'other'] as const).map((direction) => (
                  <span key={direction} className="nepv-landscape-key-item">
                    <span
                      className={`nepv-landscape-swatch nepv-landscape-cell--${direction.replace('+', 'pos').replace('-', 'neg')}`}
                    />
                    {direction}
                  </span>
                ))}
              </div>
              <p className="nepv-landscape-basins">
                This helps reveal basins of attraction: regions of starting guesses
                that end in the same self-consistent direction. “Other” does not
                mean wrong; it means the final direction is not close to +x, -x,
                +y, or -y.
              </p>
            </div>
          </article>

          <article
            className="nepv-card nepv-card--target nepv-card--secondary"
            aria-labelledby="nepv-target-heading"
          >
            <header className="nepv-card-header">
              <h2 id="nepv-target-heading" className="nepv-card-title">
                Self-consistency target
              </h2>
              <p className="nepv-card-lead">
                The goal is not just to find an eigenvector of one fixed matrix.
              </p>
            </header>
            <div className="nepv-card-body">
              <div className="nepv-target-equation">
                <span>v</span>
                <span className="nepv-target-symbol">≈</span>
                <span>top eigenvector of H(v)</span>
              </div>
              <p className="nepv-target-text">
                A direction is self-consistent when it creates a matrix whose
                preferred direction points back to itself. In this run, the last
                step {appearsConvergent ? 'appears self-consistent for this toy model.' : 'does not clearly settle yet.'}
              </p>
            </div>
          </article>

          <div className="nepv-tip-grid" aria-label="Try this and what can go wrong">
            <article
              className="nepv-card nepv-card--tip nepv-card--secondary"
              aria-labelledby="nepv-try-heading"
            >
              <header className="nepv-card-header">
                <h2 id="nepv-try-heading" className="nepv-card-title">
                  Try this
                </h2>
              </header>
              <div className="nepv-card-body">
                <ol className="nepv-tip-list">
                  <li>
                    <strong>Drag the purple start point.</strong>
                    <span>Watch how a different first guess changes the whole path.</span>
                  </li>
                  <li>
                    <strong>Compare Simple and Twisted.</strong>
                    <span>Simple usually settles toward basic directions; Twisted can create richer motion.</span>
                  </li>
                  <li>
                    <strong>Increase twist.</strong>
                    <span>A larger twist makes the map react more strongly to the current direction.</span>
                  </li>
                  <li>
                    <strong>Check the movement graph.</strong>
                    <span>If it shrinks toward zero, the iteration appears to settle.</span>
                  </li>
                </ol>
              </div>
            </article>

            <article
              className="nepv-card nepv-card--tip nepv-card--secondary"
              aria-labelledby="nepv-wrong-heading"
            >
              <header className="nepv-card-header">
                <h2 id="nepv-wrong-heading" className="nepv-card-title">
                  What can go wrong?
                </h2>
              </header>
              <div className="nepv-card-body">
                <ol className="nepv-tip-list">
                  <li>
                    <strong>The path may not settle.</strong>
                    <span>SCF iteration is intuitive, but convergence is not guaranteed.</span>
                  </li>
                  <li>
                    <strong>The result may depend on the starting angle.</strong>
                    <span>Different initial guesses can end in different self-consistent directions.</span>
                  </li>
                  <li>
                    <strong>A tiny residual is not the whole story.</strong>
                    <span>It means the current step matches its matrix well, not that it is the only possible solution.</span>
                  </li>
                  <li>
                    <strong>This is only a 2D toy model.</strong>
                    <span>Real NEPv problems can involve large matrices, multiple eigenvectors, and specialized operators.</span>
                  </li>
                </ol>
              </div>
            </article>
          </div>
        </div>

        <aside className="nepv-workbench-side" aria-label="Controls and matrix">
          <article
            className="nepv-card nepv-card--controls"
            aria-labelledby="nepv-card-controls-title"
          >
            <header className="nepv-card-header">
              <h2 id="nepv-card-controls-title" className="nepv-card-title">
                Controls
              </h2>
              <p className="nepv-card-lead">
                Pick a toy model and tune parameters. The circle and sliders stay
                in sync for the starting direction.
              </p>
            </header>
            <div className="nepv-card-body">
              <section className="nepv-controls" aria-label="Parameter controls">
                <fieldset className="nepv-model-fieldset">
                  <legend className="nepv-model-legend">Model</legend>
                  <div className="nepv-model-options">
                    <label className="nepv-model-option">
                      <input
                        type="radio"
                        name="nepv-model"
                        value="simple"
                        checked={model === 'simple'}
                        onChange={() => {
                          setModel('simple')
                          bumpMatrixReset()
                        }}
                      />
                      <span>Simple feedback model</span>
                    </label>
                    <label className="nepv-model-option">
                      <input
                        type="radio"
                        name="nepv-model"
                        value="twisted"
                        checked={model === 'twisted'}
                        onChange={() => {
                          setModel('twisted')
                          bumpMatrixReset()
                        }}
                      />
                      <span>Twisted operator model</span>
                    </label>
                  </div>
                </fieldset>

                <div className="nepv-field-block">
                  <div className="nepv-field">
                    <label htmlFor="angle-range">Initial angle (deg)</label>
                    <input
                      id="angle-range"
                      type="range"
                      min={0}
                      max={360}
                      step={0.5}
                      value={angleDeg}
                      onChange={(e) => {
                        setAngleDeg(Number(e.target.value))
                        bumpMatrixReset()
                      }}
                    />
                    <input
                      id="angle-num"
                      type="number"
                      min={0}
                      max={360}
                      step={0.1}
                      value={angleDeg}
                      onChange={(e) => {
                        setAngleDeg(
                          clamp(
                            parseFinite(Number(e.target.value), angleDeg),
                            0,
                            360,
                          ),
                        )
                        bumpMatrixReset()
                      }}
                    />
                  </div>
                  <p className="nepv-field-hint">
                    Where the first guess starts on the circle (or drag the start
                    point on the diagram).
                  </p>
                </div>

                <div className="nepv-field-block">
                  <div className="nepv-field">
                    <label htmlFor="alpha-range">α</label>
                    <input
                      id="alpha-range"
                      type="range"
                      min={-2}
                      max={2}
                      step={0.01}
                      value={alpha}
                      onChange={(e) => {
                        setAlpha(Number(e.target.value))
                        bumpMatrixReset()
                      }}
                    />
                    <input
                      id="alpha-num"
                      type="number"
                      min={-2}
                      max={2}
                      step={0.01}
                      value={alpha}
                      onChange={(e) => {
                        setAlpha(
                          clamp(
                            parseFinite(Number(e.target.value), alpha),
                            -2,
                            2,
                          ),
                        )
                        bumpMatrixReset()
                      }}
                    />
                  </div>
                  <p className="nepv-field-hint">
                    How strongly the vector affects the matrix’s main direction
                    strengths.
                  </p>
                </div>

                <div className="nepv-field-block">
                  <div className="nepv-field">
                    <label htmlFor="beta-range">β</label>
                    <input
                      id="beta-range"
                      type="range"
                      min={-2}
                      max={2}
                      step={0.01}
                      value={beta}
                      onChange={(e) => {
                        setBeta(Number(e.target.value))
                        bumpMatrixReset()
                      }}
                    />
                    <input
                      id="beta-num"
                      type="number"
                      min={-2}
                      max={2}
                      step={0.01}
                      value={beta}
                      onChange={(e) => {
                        setBeta(
                          clamp(
                            parseFinite(Number(e.target.value), beta),
                            -2,
                            2,
                          ),
                        )
                        bumpMatrixReset()
                      }}
                    />
                  </div>
                  <p className="nepv-field-hint">
                    How strongly <code>x</code> and <code>y</code> mix together.
                  </p>
                </div>

                {model === 'twisted' ? (
                  <div className="nepv-field-block">
                    <div className="nepv-field">
                      <label htmlFor="twist-range">twist</label>
                      <input
                        id="twist-range"
                        type="range"
                        min={-2}
                        max={2}
                        step={0.01}
                        value={twist}
                        onChange={(e) => {
                          setTwist(Number(e.target.value))
                          bumpMatrixReset()
                        }}
                      />
                      <input
                        id="twist-num"
                        type="number"
                        min={-2}
                        max={2}
                        step={0.01}
                        value={twist}
                        onChange={(e) => {
                          setTwist(
                            clamp(
                              parseFinite(Number(e.target.value), twist),
                              -2,
                              2,
                            ),
                          )
                          bumpMatrixReset()
                        }}
                      />
                    </div>
                    <p className="nepv-field-hint">
                      In the twisted model, how much the vector direction rotates
                      the matrix / map.
                    </p>
                  </div>
                ) : null}

                <div className="nepv-field-block">
                  <div className="nepv-field">
                    <label htmlFor="iter-range">Iterations</label>
                    <input
                      id="iter-range"
                      type="range"
                      min={1}
                      max={ITER_MAX}
                      step={1}
                      value={iterationsInt}
                      onChange={(e) => {
                        setIterations(Number(e.target.value))
                        bumpMatrixReset()
                      }}
                    />
                    <input
                      id="iter-num"
                      type="number"
                      min={1}
                      max={ITER_MAX}
                      step={1}
                      value={iterationsInt}
                      onChange={(e) => {
                        const v = Number(e.target.value)
                        if (Number.isFinite(v)) {
                          setIterations(clamp(Math.round(v), 1, ITER_MAX))
                          bumpMatrixReset()
                        }
                      }}
                    />
                  </div>
                </div>
              </section>
            </div>
          </article>

          <article
            className="nepv-card nepv-card--matrix"
            aria-labelledby="nepv-matrix-title"
          >
            <header className="nepv-card-header">
              <h2 id="nepv-matrix-title" className="nepv-card-title">
                Live matrix <span className="nepv-matrix-title-fn">H(v)</span>
              </h2>
              <p className="nepv-card-lead">
                <span className="nepv-dterm">H(v)</span> is the map created by
                the current vector. It is built from the vector at{' '}
                <span className="nepv-dterm">step {activeMatrixStep}</span>:{' '}
                <code className="nepv-vec nepv-vec--inline">
                  {formatVec2(vForMatrix, 4)}
                </code>
                . Click a row under “Correctness checks” to inspect another step.
              </p>
            </header>
            <div className="nepv-card-body">
              <div className="nepv-matrix" role="group" aria-label="H entries">
                <div className="nepv-matrix-row">
                  <span className="nepv-matrix-cell">{fmtMatrix(Hlive[0][0])}</span>
                  <span className="nepv-matrix-cell">{fmtMatrix(Hlive[0][1])}</span>
                </div>
                <div className="nepv-matrix-row">
                  <span className="nepv-matrix-cell">{fmtMatrix(Hlive[1][0])}</span>
                  <span className="nepv-matrix-cell">{fmtMatrix(Hlive[1][1])}</span>
                </div>
              </div>
              <div className="nepv-formula-panel" aria-label="Selected model formula">
                <p className="nepv-formula-note">
                  This formula defines the map created by the current vector.
                </p>
                {model === 'simple' ? (
                  <>
                    <p className="nepv-formula-title">Simple feedback model</p>
                    <div className="nepv-equation-block" aria-label="Simple feedback model equation">
                      <span className="nepv-equation-name">H(v) =</span>
                      <div className="nepv-equation-matrix">
                        <span>1 + αx²</span>
                        <span>βxy</span>
                        <span>βxy</span>
                        <span>2 + αy²</span>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="nepv-formula-title">Twisted operator model</p>
                    <div className="nepv-equation-block" aria-label="Twisted operator diagonal matrix">
                      <span className="nepv-equation-name">D(v) =</span>
                      <div className="nepv-equation-matrix">
                        <span>1 + αx²</span>
                        <span>0</span>
                        <span>0</span>
                        <span>2 + βy²</span>
                      </div>
                    </div>
                    <code className="nepv-equation-line">
                      φ = twist · atan2(y, x)
                    </code>
                    <code className="nepv-equation-line">
                      H(v) = R(φ) D(v) R(φ)ᵀ
                    </code>
                  </>
                )}
              </div>
            </div>
          </article>

          <p className="nepv-run-summary">
            Model:{' '}
            <span className="nepv-dterm">
              {model === 'simple' ? 'Simple feedback' : 'Twisted operator'}
            </span>
            . θ = {angleDeg.toFixed(1)}° →{' '}
            <code className="nepv-vec nepv-vec--inline">{formatVec2(v0, 4)}</code>.{' '}
            {iterationsInt} iteration{iterationsInt === 1 ? '' : 's'} (
            {history.length} vectors).
          </p>

        <article
          className="nepv-card nepv-card--report nepv-card--secondary"
          aria-labelledby="nepv-report-heading"
        >
          <header className="nepv-card-header">
            <h2 id="nepv-report-heading" className="nepv-card-title">
              Generated insight report
            </h2>
            <p className="nepv-card-lead">
              Generated from the current run’s computed vectors and residuals.
            </p>
          </header>
          <div className="nepv-card-body">
            <div className="nepv-report-verdict">
              <span className="nepv-report-verdict-label">Readout</span>
              <strong>{reportStatus}</strong>
              <p>{insightInterpretation}</p>
            </div>
            <dl className="nepv-report-list">
              <div>
                <dt>Movement</dt>
                <dd>{movementQuality}</dd>
              </div>
              {appearsCyclic ? (
                <div>
                  <dt>Cycle check</dt>
                  <dd>
                    period {cycleInfo.period}, error {formatScalar(cycleInfo.error)}
                  </dd>
                </div>
              ) : null}
              <div>
                <dt>Shrink ratio</dt>
                <dd>{formatRatio(movementRatio)}</dd>
              </div>
              <div>
                <dt>Residual</dt>
                <dd>{residualQuality}</dd>
              </div>
              <div>
                <dt>Direction</dt>
                <dd>
                  {axisLike
                    ? `axis-like (${finalDirection})`
                    : 'between axis labels'}
                </dd>
              </div>
              <div>
                <dt>Final vector</dt>
                <dd>
                  <code className="nepv-vec">{formatVec2(finalVector)}</code>
                </dd>
              </div>
              <div>
                <dt>λ / residual</dt>
                <dd>
                  {formatScalar(finalMetrics.eigenvalue)} /{' '}
                  {formatScalar(finalMetrics.residual)}
                </dd>
              </div>
              <div>
                <dt>Final movement</dt>
                <dd>{formatScalar(finalMetrics.change)}</dd>
              </div>
            </dl>
            <p className="nepv-report-interpretation">{reportNextStep}</p>
          </div>
        </article>
        </aside>
      </section>

      <article
        className="nepv-card nepv-card--diagnostics nepv-card--secondary"
        aria-labelledby="nepv-diag-heading"
      >
        <header className="nepv-card-header">
          <h2 id="nepv-diag-heading" className="nepv-card-title">
            Correctness checks
          </h2>
          <p className="nepv-card-lead nepv-diag-explain">
            Each row is one SCF step. <span className="nepv-dterm">‖v‖</span>{' '}
            should stay near 1 because vectors are normalized.{' '}
            <span className="nepv-dterm">λ</span> is the eigenvalue for that
            step’s matrix. <span className="nepv-dterm">Residual</span> measures
            how well <code>Hv ≈ λv</code>; smaller is better.{' '}
            <span className="nepv-dterm">Change</span> shows how far the vector
            moved from the previous step. Step 0 can have a larger residual
            because it is only the initial guess before the first update.
          </p>
        </header>
        <div className="nepv-card-body">
          <div className="nepv-diag-table-wrap">
            <div className="nepv-steps-head" aria-hidden="true">
              <span className="nepv-col-step">step</span>
              <span className="nepv-col-vec">v</span>
              <span className="nepv-col-num">‖v‖</span>
              <span className="nepv-col-num">λ</span>
              <span className="nepv-col-num">residual</span>
              <span className="nepv-col-num">change</span>
            </div>
            <ol className="nepv-steps nepv-steps--compact">
              {history.map((v, i) => {
                const m = stepMetrics[i]
                const picked = i === activeMatrixStep
                return (
                  <li
                    key={i}
                    className={
                      picked ? 'nepv-step-row nepv-step-row--active' : 'nepv-step-row'
                    }
                    onClick={() => setMatrixStep(i)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setMatrixStep(i)
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    title="Click to show H(v) for this step’s vector"
                  >
                    <span className="nepv-step-label">step {i}</span>
                    <code className="nepv-vec">{formatVec2(v)}</code>
                    <span className="nepv-metric nepv-m-norm" title="‖v‖">
                      {formatScalar(m.norm)}
                    </span>
                    <span className="nepv-metric nepv-m-lam" title="λ">
                      {formatScalar(m.eigenvalue)}
                    </span>
                    <span className="nepv-metric nepv-m-res" title="residual">
                      {formatScalar(m.residual)}
                    </span>
                    <span className="nepv-metric nepv-m-chg" title="change">
                      {formatScalar(m.change)}
                    </span>
                  </li>
                )
              })}
            </ol>
          </div>
        </div>
      </article>

      <article
        className="nepv-card nepv-card--explain nepv-card--secondary"
        aria-labelledby="nepv-explain-heading"
      >
        <header className="nepv-card-header">
          <h2 id="nepv-explain-heading" className="nepv-card-title">
            Limitations and honesty
          </h2>
        </header>
        <div className="nepv-card-body">
          <div className="nepv-explain-short">
            <p>
              This demo uses small 2D toy models so the geometry is easy to see
              on a circle. It is not a full NEPv solver and it is not tied to a
              real physics or engineering application.
            </p>
            <p>
              The <span className="nepv-dterm">Simple feedback model</span> is
              mainly for learning the basic SCF loop. The{' '}
              <span className="nepv-dterm">Twisted operator model</span> is
              designed to make the dependency more visible: the vector changes
              the orientation of the matrix, so the path can move in less obvious
              ways.
            </p>
            <p>
              A small residual and shrinking movement suggest that this toy
              iteration appears self-consistent, but they do not prove uniqueness
              or global correctness.
            </p>
          </div>
        </div>
      </article>
    </main>
  )
}
