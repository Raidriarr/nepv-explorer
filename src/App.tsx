import { useMemo } from 'react'
import { formatVec2, runNepvIterations } from './lib/nepv'
import './App.css'

/** Demo parameters for the first prototype. */
const ALPHA = 0.5
const BETA = 0.35
const V0: [number, number] = [0.6, 0.8]

export default function App() {
  const history = useMemo(
    () =>
      runNepvIterations({
        alpha: ALPHA,
        beta: BETA,
        v0: V0,
        iterations: 10,
      }),
    [],
  )

  return (
    <main className="nepv-app">
      <h1>NEPv toy iteration (2D)</h1>
      <p className="nepv-params">
        α = {ALPHA}, β = {BETA}, starting v₀ = {formatVec2(V0)} (normalized before
        step 0).
      </p>
      <p className="nepv-formula">
        H(v) = [[1 + αx², βxy], [βxy, 2 + αy²]] for unit v = [x, y]. Each step: v
        ← dominant unit eigenvector of H(v). Ten steps below.
      </p>
      <ol className="nepv-steps">
        {history.map((v, i) => (
          <li key={i}>
            <span className="nepv-step-label">step {i}</span>
            <code className="nepv-vec">{formatVec2(v)}</code>
          </li>
        ))}
      </ol>
    </main>
  )
}
