import type { Vec2 } from '../lib/nepv'
import './UnitCircleView.css'

export type UnitCircleViewProps = Readonly<{
  history: readonly Vec2[]
}>

const VIEW = 320
const CX = VIEW / 2
const CY = VIEW / 2
const R = 118

function toSvg(v: Vec2): { x: number; y: number } {
  return { x: CX + v[0] * R, y: CY - v[1] * R }
}

export function UnitCircleView({ history }: UnitCircleViewProps) {
  if (history.length === 0) {
    return null
  }

  const pts = history.map(toSvg)
  const polyPoints = pts.map((p) => `${p.x},${p.y}`).join(' ')
  const last = history.length - 1
  const single = history.length === 1

  return (
    <figure className="unit-circle-view">
      <figcaption className="unit-circle-caption">
        Unit circle: each point is v<sub>k</sub>; chords follow iteration order
        (x right, y up).
      </figcaption>
      <svg
        className="unit-circle-svg"
        viewBox={`0 0 ${VIEW} ${VIEW}`}
        width={VIEW}
        height={VIEW}
        role="img"
        aria-label="NEPv iteration vectors plotted on the unit circle with connecting path"
      >
        <line
          className="unit-circle-axis"
          x1={CX - R - 14}
          y1={CY}
          x2={CX + R + 14}
          y2={CY}
        />
        <line
          className="unit-circle-axis"
          x1={CX}
          y1={CY - R - 14}
          x2={CX}
          y2={CY + R + 14}
        />
        <circle
          className="unit-circle-outline"
          cx={CX}
          cy={CY}
          r={R}
          fill="none"
        />
        {pts.length > 1 ? (
          <polyline
            className="unit-circle-path"
            points={polyPoints}
            fill="none"
          />
        ) : null}
        {pts.map((p, i) => {
          const isStart = i === 0
          const isEnd = i === last
          let pointClass = 'unit-circle-point'
          if (single) {
            pointClass += ' unit-circle-point--solo'
          } else {
            if (isStart) {
              pointClass += ' unit-circle-point--start'
            }
            if (isEnd) {
              pointClass += ' unit-circle-point--end'
            }
          }
          const r =
            single || isStart || isEnd
              ? single
                ? 8
                : 7
              : 4.5
          return (
            <circle
              key={i}
              className={pointClass}
              cx={p.x}
              cy={p.y}
              r={r}
            />
          )
        })}
      </svg>
      <div className="unit-circle-key">
        <span className="unit-circle-key-item">
          <span className="unit-circle-swatch unit-circle-swatch--start" />{' '}
          start (step 0)
        </span>
        <span className="unit-circle-key-item">
          <span className="unit-circle-swatch unit-circle-swatch--mid" />{' '}
          intermediate
        </span>
        <span className="unit-circle-key-item">
          <span className="unit-circle-swatch unit-circle-swatch--end" />{' '}
          final
        </span>
      </div>
    </figure>
  )
}
