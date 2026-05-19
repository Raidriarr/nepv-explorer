import { useState } from 'react'
import {
  formatScalar,
  formatVec2,
  runNepvIterations,
  stepMetricsForHistory,
} from './lib/nepv'
import { UnitCircleView } from './components/UnitCircleView'
import './App.css'

/** Matches the earlier default [0.6, 0.8] (already unit). */
const DEFAULT_ANGLE_DEG = (Math.atan2(0.8, 0.6) * 180) / Math.PI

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

export default function App() {
  const [alpha, setAlpha] = useState(0.5)
  const [beta, setBeta] = useState(0.35)
  const [angleDeg, setAngleDeg] = useState(DEFAULT_ANGLE_DEG)
  const [iterations, setIterations] = useState(10)

  const iterationsInt = clamp(Math.round(iterations), 1, 100)
  const v0 = angleDegToUnitVec(angleDeg)

  const history = runNepvIterations({
    alpha,
    beta,
    v0,
    iterations: iterationsInt,
  })
  const stepMetrics = stepMetricsForHistory(alpha, beta, history)

  return (
    <main className="nepv-app">
      <header className="nepv-header">
        <h1 className="nepv-title">NEPv Explorer</h1>
        <p className="nepv-subtitle">
          Interactive 2D demo of a nonlinear eigenvector formulation{' '}
          <code className="nepv-subtitle-code">H(v)v = λv</code>: pick parameters
          and a starting direction, run a small self-consistent-field (SCF) loop,
          then read the iteration on the unit circle and in the diagnostics table.
        </p>
      </header>

      <article
        className="nepv-card nepv-card--explain"
        aria-labelledby="nepv-explain-heading"
      >
        <header className="nepv-card-header">
          <h2 id="nepv-explain-heading" className="nepv-card-title">
            What you are looking at
          </h2>
        </header>
        <div className="nepv-card-body">
          <div className="nepv-explain">
            <h3>1. Ordinary eigenvalue problem</h3>
            <p>
              In the usual linear problem, you pick a fixed matrix <code>A</code>{' '}
              and ask for a number <code>λ</code> and a nonzero direction{' '}
              <code>v</code> that satisfy <code>Av = λv</code>. The matrix never
              moves: only <code>v</code> and <code>λ</code> are unknown.
            </p>

            <h3>2. Nonlinear eigenvector (NEPv) idea</h3>
            <p>
              Here the matrix itself depends on the candidate vector. Write it as{' '}
              <code>H(v)</code>. The relation is still “matrix times vector equals
              scalar times vector,” but now it reads <code>H(v)v = λv</code>.
              Because <code>H</code> changes when <code>v</code> changes, this is
              not a single standard eigenproblem; the unknown <code>v</code>{' '}
              appears both inside and outside <code>H</code>.
            </p>

            <h3>3. Self-consistent field (SCF) iteration</h3>
            <p>
              A simple fixed-point idea is: start with a guess for <code>v</code>,
              build <code>H(v)</code> from that guess, solve the dominant eigenpair
              of that matrix (largest <code>λ</code> and a matching <code>v</code>),
              then treat the new <code>v</code> as the next guess and repeat. Each
              pass replaces the vector with the leading eigenvector of the matrix
              built from the previous vector. That is the loop shown in the table
              and on the circle.
            </p>

            <h3>4. Parameters α and β</h3>
            <p>
              In this toy model, <code>H(v)</code> uses your unit vector{' '}
              <code>v = [x, y]</code> in a very small pattern with two knobs:
            </p>
            <ul className="nepv-explain-list">
              <li>
                <code>α</code> scales how strongly the <code>x</code> and{' '}
                <code>y</code> components feed back into their own diagonal entries
                (a “self” effect along each axis).
              </li>
              <li>
                <code>β</code> scales the off-diagonal terms that mix{' '}
                <code>x</code> and <code>y</code> (coupling between the two
                directions).
              </li>
            </ul>

            <p className="nepv-explain-limit" role="note">
              Limitation: this page is a 2D educational sketch with a hand-built{' '}
              <code>H(v)</code>. It is not a full nonlinear eigenvalue (NEPv)
              solver and does not represent real physics or production algorithms.
            </p>
          </div>
        </div>
      </article>

      <div className="nepv-demo-layout">
        <article
          className="nepv-card nepv-card--controls"
          aria-labelledby="nepv-card-controls-title"
        >
          <header className="nepv-card-header">
            <h2 id="nepv-card-controls-title" className="nepv-card-title">
              Parameters
            </h2>
            <p className="nepv-card-lead">
              Adjust the model and iteration count; results update immediately.
            </p>
          </header>
          <div className="nepv-card-body">
            <section className="nepv-controls" aria-label="Parameter controls">
              <div className="nepv-field">
                <label htmlFor="alpha-range">α</label>
                <input
                  id="alpha-range"
                  type="range"
                  min={-2}
                  max={2}
                  step={0.01}
                  value={alpha}
                  onChange={(e) => setAlpha(Number(e.target.value))}
                />
                <input
                  id="alpha-num"
                  type="number"
                  min={-2}
                  max={2}
                  step={0.01}
                  value={alpha}
                  onChange={(e) =>
                    setAlpha(
                      clamp(parseFinite(Number(e.target.value), alpha), -2, 2),
                    )
                  }
                />
              </div>
              <div className="nepv-field">
                <label htmlFor="beta-range">β</label>
                <input
                  id="beta-range"
                  type="range"
                  min={-2}
                  max={2}
                  step={0.01}
                  value={beta}
                  onChange={(e) => setBeta(Number(e.target.value))}
                />
                <input
                  id="beta-num"
                  type="number"
                  min={-2}
                  max={2}
                  step={0.01}
                  value={beta}
                  onChange={(e) =>
                    setBeta(
                      clamp(parseFinite(Number(e.target.value), beta), -2, 2),
                    )
                  }
                />
              </div>
              <div className="nepv-field">
                <label htmlFor="angle-range">Initial angle (deg)</label>
                <input
                  id="angle-range"
                  type="range"
                  min={0}
                  max={360}
                  step={0.5}
                  value={angleDeg}
                  onChange={(e) => setAngleDeg(Number(e.target.value))}
                />
                <input
                  id="angle-num"
                  type="number"
                  min={0}
                  max={360}
                  step={0.1}
                  value={angleDeg}
                  onChange={(e) =>
                    setAngleDeg(
                      clamp(
                        parseFinite(Number(e.target.value), angleDeg),
                        0,
                        360,
                      ),
                    )
                  }
                />
              </div>
              <div className="nepv-field">
                <label htmlFor="iter-range">Iterations</label>
                <input
                  id="iter-range"
                  type="range"
                  min={1}
                  max={100}
                  step={1}
                  value={iterationsInt}
                  onChange={(e) => setIterations(Number(e.target.value))}
                />
                <input
                  id="iter-num"
                  type="number"
                  min={1}
                  max={100}
                  step={1}
                  value={iterationsInt}
                  onChange={(e) => {
                    const v = Number(e.target.value)
                    if (Number.isFinite(v)) {
                      setIterations(clamp(Math.round(v), 1, 100))
                    }
                  }}
                />
              </div>
            </section>
          </div>
        </article>

        <article
          className="nepv-card nepv-card--viz"
          aria-labelledby="nepv-card-viz-title"
        >
          <header className="nepv-card-header">
            <h2 id="nepv-card-viz-title" className="nepv-card-title">
              Visualization
            </h2>
            <p className="nepv-card-lead">
              Current guess on the unit circle and the model definition in use.
            </p>
          </header>
          <div className="nepv-card-body">
            <p className="nepv-params">
              v₀ = [cos θ, sin θ] with θ = {angleDeg.toFixed(2)}° →{' '}
              <code className="nepv-vec">{formatVec2(v0)}</code> (unit; engine
              still normalizes at step 0).
            </p>
            <p className="nepv-formula">
              H(v) = [[1 + αx², βxy], [βxy, 2 + αy²]] for unit v = [x, y]. Each
              step: v ← dominant unit eigenvector of H(v). Showing{' '}
              {iterationsInt} iteration{iterationsInt === 1 ? '' : 's'} (
              {history.length} vectors including initial).
            </p>
            <UnitCircleView history={history} />
          </div>
        </article>

        <article
          className="nepv-card nepv-card--diagnostics"
          aria-labelledby="nepv-card-diag-title"
        >
          <header className="nepv-card-header">
            <h2 id="nepv-card-diag-title" className="nepv-card-title">
              Iteration log
            </h2>
            <p className="nepv-card-lead">
              Per-step vector, Rayleigh quotient, residual, and move size.
            </p>
          </header>
          <div className="nepv-card-body">
            <p className="nepv-metrics-legend">
              Columns: ‖v‖; λ = vᵀHv with H = H(v_prev) (for step 0, v_prev = v₀);
              residual ‖Hv − λv‖; change ‖v − v_prev‖ (0 at step 0).
            </p>
            <div className="nepv-steps-head" aria-hidden="true">
              <span className="nepv-col-step">step</span>
              <span className="nepv-col-vec">v</span>
              <span className="nepv-col-num">‖v‖</span>
              <span className="nepv-col-num">λ</span>
              <span className="nepv-col-num">residual</span>
              <span className="nepv-col-num">change</span>
            </div>
            <ol className="nepv-steps">
              {history.map((v, i) => {
                const m = stepMetrics[i]
                return (
                  <li key={i}>
                    <span className="nepv-step-label">step {i}</span>
                    <code className="nepv-vec">{formatVec2(v)}</code>
                    <span
                      className="nepv-metric nepv-m-norm"
                      title="‖v‖"
                    >
                      {formatScalar(m.norm)}
                    </span>
                    <span
                      className="nepv-metric nepv-m-lam"
                      title="Rayleigh / eigenvalue"
                    >
                      {formatScalar(m.eigenvalue)}
                    </span>
                    <span
                      className="nepv-metric nepv-m-res"
                      title="‖Hv − λv‖"
                    >
                      {formatScalar(m.residual)}
                    </span>
                    <span
                      className="nepv-metric nepv-m-chg"
                      title="‖v − v_prev‖"
                    >
                      {formatScalar(m.change)}
                    </span>
                  </li>
                )
              })}
            </ol>
          </div>
        </article>
      </div>
    </main>
  )
}
