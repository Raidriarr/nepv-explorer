import { useCallback, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import type { Vec2 } from '../lib/nepv'
import './UnitCircleView.css'

const LAYOUT = {
  standard: { view: 320, r: 118, pad: 14 },
  hero: { view: 420, r: 156, pad: 18 },
} as const

export type UnitCircleViewProps = Readonly<{
  history: readonly Vec2[]
  variant?: 'standard' | 'hero'
  /** Initial angle in degrees; drives the draggable start handle. */
  initialAngleDeg: number
  /** Called when the user clicks or drags on the circle to set a new start angle. */
  onInitialAngleChange: (deg: number) => void
}>

function toSvg(
  v: Vec2,
  cx: number,
  cy: number,
  r: number,
): { x: number; y: number } {
  return { x: cx + v[0] * r, y: cy - v[1] * r }
}

function normalizeDeg(deg: number): number {
  let d = deg % 360
  if (d < 0) {
    d += 360
  }
  return d
}

function clientToAngleDeg(
  clientX: number,
  clientY: number,
  svg: SVGSVGElement,
  cx: number,
  cy: number,
  r: number,
  view: number,
): number {
  const rect = svg.getBoundingClientRect()
  const sx = ((clientX - rect.left) / rect.width) * view
  const sy = ((clientY - rect.top) / rect.height) * view
  const x = (sx - cx) / r
  const y = -(sy - cy) / r
  const rad = Math.atan2(y, x)
  return normalizeDeg((rad * 180) / Math.PI)
}

export function UnitCircleView({
  history,
  variant = 'standard',
  initialAngleDeg,
  onInitialAngleChange,
}: UnitCircleViewProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const draggingRef = useRef(false)

  const { view: VIEW, r: R, pad } = LAYOUT[variant]
  const CX = VIEW / 2
  const CY = VIEW / 2

  const pickAngle = useCallback(
    (clientX: number, clientY: number) => {
      const svg = svgRef.current
      if (!svg) {
        return
      }
      const deg = clientToAngleDeg(clientX, clientY, svg, CX, CY, R, VIEW)
      onInitialAngleChange(deg)
    },
    [CX, CY, R, VIEW, onInitialAngleChange],
  )

  if (history.length === 0) {
    return null
  }

  const pts = history.map((v) => toSvg(v, CX, CY, R))
  const polyPoints = pts.map((p) => `${p.x},${p.y}`).join(' ')
  const last = history.length - 1
  const single = history.length === 1
  const startPt = pts[0]

  const onSvgPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) {
      return
    }
    draggingRef.current = true
    e.currentTarget.setPointerCapture(e.pointerId)
    pickAngle(e.clientX, e.clientY)
  }

  const onSvgPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) {
      return
    }
    pickAngle(e.clientX, e.clientY)
  }

  const onSvgPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    draggingRef.current = false
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  const figureClass =
    variant === 'hero'
      ? 'unit-circle-view unit-circle-view--hero unit-circle-view--interactive'
      : 'unit-circle-view unit-circle-view--interactive'

  return (
    <figure className={figureClass}>
      <figcaption className="unit-circle-caption">
        Drag the <strong>start</strong> point (or click anywhere on the circle) to
        set your first guess. Other dots show later SCF steps (x right, y up).
        Each jump means: build a new H(v), then take its preferred eigenvector as
        the next guess.
      </figcaption>
      <svg
        ref={svgRef}
        className="unit-circle-svg"
        viewBox={`0 0 ${VIEW} ${VIEW}`}
        width={VIEW}
        height={VIEW}
        role="img"
        aria-label="Interactive unit circle: drag or click to set the initial direction"
        onPointerDown={onSvgPointerDown}
        onPointerMove={onSvgPointerMove}
        onPointerUp={onSvgPointerUp}
        onPointerCancel={onSvgPointerUp}
      >
        <line
          className="unit-circle-axis"
          x1={CX - R - pad}
          y1={CY}
          x2={CX + R + pad}
          y2={CY}
        />
        <line
          className="unit-circle-axis"
          x1={CX}
          y1={CY - R - pad}
          x2={CX}
          y2={CY + R + pad}
        />
        <circle
          className="unit-circle-outline"
          cx={CX}
          cy={CY}
          r={R}
          fill="none"
        />
        <circle
          className="unit-circle-hit"
          cx={CX}
          cy={CY}
          r={R}
          fill="transparent"
          stroke="none"
        />
        {pts.length > 1 ? (
          <polyline
            className="unit-circle-path"
            points={polyPoints}
            fill="none"
            pointerEvents="none"
          />
        ) : null}
        {pts.map((p, i) => {
          if (i === 0) {
            return null
          }
          const isEnd = i === last
          let pointClass = 'unit-circle-point'
          if (single) {
            pointClass += ' unit-circle-point--solo'
          } else if (isEnd) {
            pointClass += ' unit-circle-point--end'
          }
          const pr = isEnd ? 7 : 4.5
          return (
            <circle
              key={i}
              className={pointClass}
              cx={p.x}
              cy={p.y}
              r={pr}
              pointerEvents="none"
            />
          )
        })}
        <g className="unit-circle-start-handle" pointerEvents="none">
          <circle
            className="unit-circle-start-halo"
            cx={startPt.x}
            cy={startPt.y}
            r={16}
          />
          <circle
            className="unit-circle-point unit-circle-point--start"
            cx={startPt.x}
            cy={startPt.y}
            r={9}
          />
        </g>
        <title>{`Start angle: ${initialAngleDeg.toFixed(1)}°`}</title>
      </svg>
      <div className="unit-circle-key">
        <span className="unit-circle-key-item">
          <span className="unit-circle-swatch unit-circle-swatch--start" />{' '}
          start (drag me)
        </span>
        <span className="unit-circle-key-item">
          <span className="unit-circle-swatch unit-circle-swatch--mid" />{' '}
          between
        </span>
        <span className="unit-circle-key-item">
          <span className="unit-circle-swatch unit-circle-swatch--end" />{' '}
          latest
        </span>
      </div>
    </figure>
  )
}
