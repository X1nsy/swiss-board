import type { PointerEvent as ReactPointerEvent, ReactNode, RefObject } from 'react'
import type { Arrow, Doc, Label, Pin, Point, Shape, Stroke, Tool } from '../types'
import { PIN_RADIUS, arrowEndStub, arrowHeadPath, arrowMidpoint, arrowPath, arrowStartHeadPath, arrowStartStub, shapeLabelSize } from '../lib/geometry'
import { inkPath } from '../lib/brush'

interface SceneProps {
  doc: Doc
  tool: Tool
  sceneRef: RefObject<SVGSVGElement | null>
  zoom: number
  pan: Point
  onElementPointerDown: (event: ReactPointerEvent, id: string) => void
  onElementDoubleClick: (id: string) => void
}

function ShapeNode({
  shape,
  onPointerDown,
  onDoubleClick,
}: {
  shape: Shape
  onPointerDown: (event: ReactPointerEvent) => void
  onDoubleClick: () => void
}) {
  const stroke = 'var(--stroke-primary)'
  const sw = 2.2
  const label = shape.label.trim()
  const cx = shape.x + shape.w / 2
  const cy = shape.y + shape.h / 2
  const fontSize = shapeLabelSize(shape)

  let body: ReactNode = null
  if (shape.kind === 'rect') {
    body = <rect x={shape.x} y={shape.y} width={shape.w} height={shape.h} fill="transparent" stroke={stroke} strokeWidth={sw} />
  } else if (shape.kind === 'circle') {
    body = (
      <ellipse
        cx={cx}
        cy={cy}
        rx={shape.w / 2}
        ry={shape.h / 2}
        fill="transparent"
        stroke={stroke}
        strokeWidth={sw}
      />
    )
  } else if (shape.kind === 'door') {
    const hingeX = shape.x
    const hingeY = shape.y + shape.h
    const r = Math.min(shape.w, shape.h)
    body = (
      <g fill="none" stroke={stroke} strokeWidth={sw}>
        <path d={`M ${shape.x + r} ${hingeY} A ${r} ${r} 0 0 0 ${shape.x} ${hingeY - r}`} />
        <path d={`M ${hingeX} ${hingeY} L ${shape.x} ${hingeY - r}`} />
      </g>
    )
  } else {
    const midY = shape.y + shape.h / 2
    const thickness = Math.max(shape.h, 6)
    body = (
      <g stroke={stroke} strokeWidth={thickness} fill="none" strokeLinecap="butt">
        <path d={`M ${shape.x} ${midY} L ${shape.x + shape.w} ${midY}`} />
      </g>
    )
  }

  const circleLines =
    shape.kind === 'circle' && label.includes(' ') ? label.split(/\s+/) : null

  return (
    <g
      data-id={shape.id}
      data-kind="shape"
      onPointerDown={onPointerDown}
      onDoubleClick={(e) => {
        e.stopPropagation()
        onDoubleClick()
      }}
      style={{ cursor: 'inherit' }}
    >
      {body}
      {label ? (
        <text
          x={cx}
          y={cy}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={fontSize}
          fontWeight={700}
          letterSpacing="0.04em"
          fill="var(--stroke-primary)"
          style={{ pointerEvents: 'none', userSelect: 'none' }}
        >
          {circleLines ? (
            circleLines.map((line, i) => (
              <tspan key={i} x={cx} dy={i === 0 ? -fontSize * 0.1 : fontSize * 1.05}>
                {line.toUpperCase()}
              </tspan>
            ))
          ) : (
            label.toUpperCase()
          )}
        </text>
      ) : null}
    </g>
  )
}

function ArrowNode({
  arrow,
  onPointerDown,
  onDoubleClick,
}: {
  arrow: Arrow
  onPointerDown: (event: ReactPointerEvent) => void
  onDoubleClick: () => void
}) {
  const width = arrow.width ?? 3
  const head = arrow.head ?? 18
  const label = arrow.label?.trim()
  const anchor = label ? arrowMidpoint(arrow.points, arrow.mode) : null

  return (
    <g
      data-id={arrow.id}
      data-kind="arrow"
      onPointerDown={onPointerDown}
      onDoubleClick={(e) => {
        e.stopPropagation()
        onDoubleClick()
      }}
      style={{ cursor: 'inherit' }}
    >
      <path
        d={arrowPath(arrow.points, arrow.mode)}
        fill="none"
        stroke="transparent"
        strokeWidth={Math.max(18, width + 14)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={arrowPath(arrow.points, arrow.mode)}
        fill="none"
        stroke="var(--accent-primary)"
        strokeWidth={width}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={arrow.dashed ? `${width * 3.4} ${width * 2.4}` : undefined}
      />
      {arrow.dashed ? (
        <path
          d={arrowEndStub(arrow.points, arrow.mode, head * 1.2)}
          fill="none"
          stroke="var(--accent-primary)"
          strokeWidth={width}
          strokeLinecap="round"
        />
      ) : null}
      {arrow.dashed && arrow.double ? (
        <path
          d={arrowStartStub(arrow.points, arrow.mode, head * 1.2)}
          fill="none"
          stroke="var(--accent-primary)"
          strokeWidth={width}
          strokeLinecap="round"
        />
      ) : null}
      <path d={arrowHeadPath(arrow.points, arrow.mode, head)} fill="var(--accent-primary)" />
      {arrow.double ? (
        <path d={arrowStartHeadPath(arrow.points, arrow.mode, head)} fill="var(--accent-primary)" />
      ) : null}
      {anchor && label ? (
        <text
          x={anchor.x}
          y={anchor.y - 10}
          textAnchor="middle"
          fontSize={12}
          fontWeight={700}
          letterSpacing="0.06em"
          fill="var(--stroke-primary)"
          stroke="var(--bg-canvas)"
          strokeWidth={4}
          paintOrder="stroke"
          strokeLinejoin="round"
          style={{ pointerEvents: 'none', userSelect: 'none' }}
        >
          {label.toUpperCase()}
        </text>
      ) : null}
    </g>
  )
}

function PinNode({
  pin,
  onPointerDown,
  onDoubleClick,
}: {
  pin: Pin
  onPointerDown: (event: ReactPointerEvent) => void
  onDoubleClick: () => void
}) {
  return (
    <g
      data-id={pin.id}
      data-kind="pin"
      onPointerDown={onPointerDown}
      onDoubleClick={(e) => {
        e.stopPropagation()
        onDoubleClick()
      }}
      style={{ cursor: 'inherit' }}
    >
      <circle cx={pin.x} cy={pin.y} r={PIN_RADIUS} fill="var(--accent-primary)" stroke="var(--bg-canvas)" strokeWidth={2} />
      <text
        x={pin.x}
        y={pin.y + 0.5}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={13}
        fontWeight={700}
        fill="var(--accent-contrast)"
        style={{ pointerEvents: 'none' }}
      >
        {pin.n}
      </text>
      {pin.label ? (
        <text
          x={pin.x}
          y={pin.y + PIN_RADIUS + 13}
          textAnchor="middle"
          fontSize={11}
          fill="var(--text-muted)"
          style={{ pointerEvents: 'none' }}
        >
          {pin.label}
        </text>
      ) : null}
    </g>
  )
}

function StrokeNode({ stroke, onPointerDown }: { stroke: Stroke; onPointerDown: (event: ReactPointerEvent) => void }) {
  const opacity = stroke.kind === 'highlighter' ? 0.32 : 1
  return (
    <g data-id={stroke.id} data-kind="stroke" onPointerDown={onPointerDown} style={{ cursor: 'inherit' }}>
      <path
        d={inkPath(stroke.points, stroke.kind)}
        fill="none"
        stroke="transparent"
        strokeWidth={Math.max(18, stroke.size)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={inkPath(stroke.points, stroke.kind)}
        fill="none"
        stroke={stroke.color}
        strokeWidth={stroke.size}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={opacity}
        style={{ pointerEvents: 'none' }}
      />
    </g>
  )
}

function LabelNode({
  label,
  onPointerDown,
  onDoubleClick,
}: {
  label: Label
  onPointerDown: (event: ReactPointerEvent) => void
  onDoubleClick: () => void
}) {
  return (
    <text
      data-id={label.id}
      data-kind="label"
      x={label.x}
      y={label.y}
      fontSize={label.size}
      fill="var(--stroke-primary)"
      fontWeight={600}
      letterSpacing="0.01em"
      onPointerDown={onPointerDown}
      onDoubleClick={(e) => {
        e.stopPropagation()
        onDoubleClick()
      }}
      style={{ cursor: 'inherit' }}
    >
      {label.text}
    </text>
  )
}

export function Scene({
  doc,
  tool,
  sceneRef,
  zoom,
  pan,
  onElementPointerDown,
  onElementDoubleClick,
}: SceneProps) {
  const interactive = tool === 'select' || tool === 'eraser'
  const down = (event: ReactPointerEvent, id: string) => {
    event.stopPropagation()
    onElementPointerDown(event, id)
  }

  return (
    <svg
      ref={sceneRef}
      className="scene-svg"
      style={{ pointerEvents: 'none' }}
      xmlns="http://www.w3.org/2000/svg"
    >
      <g
        className="scene-root"
        transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}
        style={{ pointerEvents: interactive ? 'auto' : 'none', cursor: 'inherit' }}
      >
        {doc.strokes.map((stroke) => (
          <StrokeNode key={stroke.id} stroke={stroke} onPointerDown={(e) => down(e, stroke.id)} />
        ))}
        {doc.shapes.map((shape) => (
          <ShapeNode
            key={shape.id}
            shape={shape}
            onPointerDown={(e) => down(e, shape.id)}
            onDoubleClick={() => onElementDoubleClick(shape.id)}
          />
        ))}
        {doc.arrows.map((arrow) => (
          <ArrowNode
            key={arrow.id}
            arrow={arrow}
            onPointerDown={(e) => down(e, arrow.id)}
            onDoubleClick={() => onElementDoubleClick(arrow.id)}
          />
        ))}
        {doc.pins.map((pin) => (
          <PinNode
            key={pin.id}
            pin={pin}
            onPointerDown={(e) => down(e, pin.id)}
            onDoubleClick={() => onElementDoubleClick(pin.id)}
          />
        ))}
        {doc.labels.map((label) => (
          <LabelNode
            key={label.id}
            label={label}
            onPointerDown={(e) => down(e, label.id)}
            onDoubleClick={() => onElementDoubleClick(label.id)}
          />
        ))}
      </g>
    </svg>
  )
}
