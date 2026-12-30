import { motion, useReducedMotion } from 'framer-motion'
import { springs } from '../ui/MotionPrimitives.jsx'
import { cn } from '../../utils/cn.js'
import ChartLines from './ChartLines.jsx'
import { ROUTES, WAYPOINTS, WING, findHighlight } from './relayData.js'

const STROKES = { single: 'stroke-sky-bright', chain: 'stroke-cyan-light', direct: 'stroke-amber-bright' }
const FILLS = { single: 'fill-sky-bright', chain: 'fill-cyan-light', direct: 'fill-amber-bright' }

/** Position and direction of an arrowhead at `t` (0 to 1) along a cubic curve. */
function getArrowTransform(d, t) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = d.match(/\d+/g).map(Number)
  const u = 1 - t
  const point = (a, b, c, e) => u ** 3 * a + 3 * u ** 2 * t * b + 3 * u * t ** 2 * c + t ** 3 * e
  const slope = (a, b, c, e) => u ** 2 * (b - a) + 2 * u * t * (c - b) + t ** 2 * (e - c)
  const angle = Math.atan2(slope(y0, y1, y2, y3), slope(x0, x1, x2, x3)) * (180 / Math.PI)
  return `translate(${point(x0, x1, x2, x3)} ${point(y0, y1, y2, y3)}) rotate(${angle})`
}

/** Light moving along a highlighted route. The dash pattern repeats every 70 units. */
function FlowPulse({ d }) {
  const isReduced = useReducedMotion()
  if (isReduced) return null
  return (
    <motion.path
      d={d}
      className="stroke-white"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeDasharray="12 58"
      initial={{ strokeDashoffset: 0, opacity: 0 }}
      animate={{ strokeDashoffset: -70, opacity: 0.95 }}
      transition={{
        strokeDashoffset: { duration: 1.1, ease: 'linear', repeat: Infinity },
        opacity: { duration: 0.2 },
      }}
    />
  )
}

function Route({ route, state }) {
  const { id, kind, d, arrows, delay } = route
  const isActive = state === 'active'
  const opacity = { idle: 0.6, active: 1, dimmed: 0.18 }[state]
  return (
    <g data-route={id} data-state={state}>
      {/* A wide faint stroke gives the glow without an expensive SVG filter. */}
      <path d={d} className={cn(STROKES[kind], 'transition-opacity duration-300')} strokeWidth="8" strokeLinecap="round" opacity={isActive ? 0.18 : 0} />
      <motion.path
        d={d}
        className={cn(STROKES[kind], 'transition-[stroke-opacity,stroke-width] duration-300')}
        strokeOpacity={opacity}
        strokeWidth={isActive ? 2.25 : 1.5}
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.8, delay, ease: 'easeOut' }}
      />
      {isActive && <FlowPulse d={d} />}
      {arrows.map((t) => (
        <g key={t} transform={getArrowTransform(d, t)}>
          <motion.path
            d="M-6 -7L5 0L-6 7L-3 0Z"
            className={cn(FILLS[kind], 'transition-opacity duration-300')}
            opacity={state === 'dimmed' ? 0.25 : 1}
            initial={false}
            animate={{ scale: isActive ? 1.35 : 1 }}
            transition={springs.press}
          />
        </g>
      ))}
    </g>
  )
}

function Waypoint({ waypoint, isActive, showLabel, onHover, onFocus }) {
  const { id, kind, x, y, label, labelX = 0, labelY, text } = waypoint
  // Only the interactive chart passes handlers; the dashboard uses it as a plain picture.
  const interaction = onHover && {
    tabIndex: 0,
    role: 'img',
    'aria-label': `${label}: ${text}`,
    onPointerEnter: () => onHover(id),
    onPointerLeave: () => onHover(null),
    onFocus: () => onFocus(id),
    onBlur: () => onFocus(null),
  }
  return (
    <g transform={`translate(${x} ${y})`} data-waypoint={id} className="outline-none" {...interaction}>
      <circle r="36" fill="transparent" />
      {/* Soft glow: three faint discs, one inside the other */}
      <motion.g className={FILLS[kind]} initial={false} animate={{ opacity: isActive ? 1 : 0, scale: isActive ? 1 : 0.6 }} transition={springs.panel}>
        <circle r="26" opacity="0.1" />
        <circle r="19" opacity="0.14" />
        <circle r="13" opacity="0.2" />
      </motion.g>
      <motion.g initial={false} animate={{ scale: isActive ? 1.3 : 1 }} transition={springs.press}>
        {id === 'result' ? (
          <>
            <circle r="14" className="stroke-white" strokeOpacity="0.4" />
            <circle r="7" className="fill-white" />
          </>
        ) : (
          <path d="M0 -9L8.5 6H-8.5Z" className={cn('fill-cockpit', isActive ? STROKES[kind] : 'stroke-white')} strokeWidth="1.6" strokeLinejoin="round" />
        )}
      </motion.g>
      {showLabel && (
        <text x={labelX} y={labelY} textAnchor="middle" className="fill-white text-[18px] font-medium select-none">{label}</text>
      )}
    </g>
  )
}

/**
 * Chart of the three ways a vote reaches the result: personally, through one delegate, or
 * through a chain of delegates. With `onHover` and `onFocus`, every waypoint reacts to the
 * pointer and to the keyboard.
 */
export default function FlightCorridor({ showLabels = true, activeId = null, onHover, onFocus, className }) {
  const highlight = findHighlight(activeId)
  const description = onHover ? { role: 'group', 'aria-label': 'תרשים: הדרכים של הקול אל התוצאה' } : { 'aria-hidden': true }

  function getRouteState(routeId) {
    if (!highlight) return 'idle'
    return highlight.routes.includes(routeId) ? 'active' : 'dimmed'
  }

  return (
    <svg viewBox="10 42 660 418" fill="none" className={cn('h-full w-full', className)} {...description}>
      <ChartLines />
      <path d={WING} className="fill-sky-bright" fillOpacity="0.045" />

      {ROUTES.map((route) => <Route key={route.id} route={route} state={getRouteState(route.id)} />)}
      {WAYPOINTS.map((waypoint) => (
        <Waypoint
          key={waypoint.id}
          waypoint={waypoint}
          isActive={waypoint.id === activeId}
          showLabel={showLabels}
          onHover={onHover}
          onFocus={onFocus}
        />
      ))}
    </svg>
  )
}
