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
      <h1>NEPv toy iteration (2D)</h1>

      <section className="nepv-controls" aria-label="Parameters">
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
              setBeta(clamp(parseFinite(Number(e.target.value), beta), -2, 2))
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
                clamp(parseFinite(Number(e.target.value), angleDeg), 0, 360),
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

      <p className="nepv-params">
        v₀ = [cos θ, sin θ] with θ = {angleDeg.toFixed(2)}° →{' '}
        <code className="nepv-vec">{formatVec2(v0)}</code> (unit; engine still
        normalizes at step 0).
      </p>
      <p className="nepv-formula">
        H(v) = [[1 + αx², βxy], [βxy, 2 + αy²]] for unit v = [x, y]. Each step: v
        ← dominant unit eigenvector of H(v). Showing {iterationsInt} iteration
        {iterationsInt === 1 ? '' : 's'} ({history.length} vectors including
        initial).
      </p>
      <UnitCircleView history={history} />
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
    </main>
  )
}
