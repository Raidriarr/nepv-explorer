import './MovementGraph.css'

export type MovementGraphProps = Readonly<{
  /** change[i] = ‖v_i − v_{i−1}‖; step 0 is typically 0 */
  changes: readonly number[]
}>

const W = 300
const H = 120
const PAD = { l: 36, r: 12, t: 14, b: 28 }
const PLOT_W = W - PAD.l - PAD.r
const PLOT_H = H - PAD.t - PAD.b

export function MovementGraph({ changes }: MovementGraphProps) {
  const n = changes.length
  if (n === 0) {
    return null
  }

  const values = changes.slice(1)
  const steps = values.length
  const maxVal = Math.max(1e-9, ...values, 0.001)

  /** x positions for step 1 … steps (skip step 0 where change is 0). */
  const xAt = (i: number) =>
    PAD.l +
    (steps <= 1 ? PLOT_W / 2 : (i / (steps - 1)) * PLOT_W)

  const yAt = (v: number) => PAD.t + PLOT_H - (v / maxVal) * PLOT_H

  const points =
    steps === 0
      ? ''
      : values
          .map((v, i) => `${xAt(i)},${yAt(v)}`)
          .join(' ')

  const last = values[values.length - 1] ?? 0
  const settling = steps >= 2 && last < values[0] * 0.35

  return (
    <figure className="movement-graph">
      <figcaption className="movement-graph-caption">
        How far each step moves on the circle (‖v<sub>new</sub> − v<sub>old</sub>‖).
        {settling
          ? ' The curve is shrinking — the iteration is settling.'
          : steps > 0 && last > 0.05
            ? ' Still moving — try more iterations or other parameters.'
            : null}
      </figcaption>
      <svg
        className="movement-graph-svg"
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        role="img"
        aria-label="Plot of step-to-step change versus iteration"
      >
        <line
          className="movement-graph-axis"
          x1={PAD.l}
          y1={PAD.t + PLOT_H}
          x2={PAD.l + PLOT_W}
          y2={PAD.t + PLOT_H}
        />
        <line
          className="movement-graph-axis"
          x1={PAD.l}
          y1={PAD.t}
          x2={PAD.l}
          y2={PAD.t + PLOT_H}
        />
        <text className="movement-graph-label" x={PAD.l} y={H - 6}>
          step
        </text>
        <text
          className="movement-graph-label movement-graph-label--y"
          x={6}
          y={PAD.t + 8}
        >
          change
        </text>
        {steps > 0 ? (
          <>
            <polyline
              className="movement-graph-line"
              points={points}
              fill="none"
            />
            {values.map((v, i) => (
              <circle
                key={i}
                className="movement-graph-dot"
                cx={xAt(i)}
                cy={yAt(v)}
                r={3.5}
              />
            ))}
          </>
        ) : (
          <text
            className="movement-graph-empty"
            x={PAD.l + PLOT_W / 2}
            y={PAD.t + PLOT_H / 2}
            textAnchor="middle"
          >
            Need at least 2 steps
          </text>
        )}
      </svg>
    </figure>
  )
}
