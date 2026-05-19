import { useCallback, useState } from 'react'
import {
  buildHForModel,
  formatScalar,
  formatVec2,
  type NepvModelKind,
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
          Think of it like a map
        </h2>
        <p className="nepv-analogy-text">
          <span className="nepv-dterm">Normal eigenproblem:</span> the map is fixed
          and we find a stable direction.{' '}
          <span className="nepv-dterm">NEPv:</span> your chosen direction changes
          the map, and the changed map suggests a new direction.{' '}
          <span className="nepv-dterm">SCF iteration</span> repeats this until the
          direction and map agree — or until the path keeps moving.
        </p>
      </aside>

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
                Built from the vector at{' '}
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
              {model === 'simple' ? (
                <p className="nepv-matrix-formula">
                  Simple model:{' '}
                  <code>[[1+αx², βxy], [βxy, 2+αy²]]</code> using{' '}
                  <code>x</code>, <code>y</code> from that <code>v</code>.
                </p>
              ) : (
                <p className="nepv-matrix-formula">
                  Twisted model: <code>D(v)=diag(1+αx², 2+βy²)</code>,{' '}
                  <code>φ = twist·atan2(y,x)</code>,{' '}
                  <code>H = R(φ) D R(φ)^T</code>.
                </p>
              )}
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
          <p className="nepv-card-lead">
            <span className="nepv-dterm">Norm</span> ≈ 1 ·{' '}
            <span className="nepv-dterm">residual</span> ≈ 0 after an update ·{' '}
            <span className="nepv-dterm">change</span> shows step-to-step motion
            (see movement graph above).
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
            In plain language
          </h2>
        </header>
        <div className="nepv-card-body">
          <div className="nepv-explain-short">
            <p>
              <span className="nepv-dterm">Simple feedback model</span> is good for
              learning the basic loop.{' '}
              <span className="nepv-dterm">Twisted operator model</span> tilts the
              map with your direction so paths on the circle are often more
              interesting.
            </p>
            <p className="nepv-explain-limit" role="note">
              Toy 2D models only — not a full NEPv solver.
            </p>
          </div>
        </div>
      </article>
    </main>
  )
}
