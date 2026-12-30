import { useState } from 'react'
import { motion } from 'framer-motion'
import { PlaneTakeoff, Undo2 } from 'lucide-react'
import { BRAND_NAME } from '../../constants/brand.js'
import { springs } from '../ui/MotionPrimitives.jsx'
import AirFlowEmblem from './AirFlowEmblem.jsx'
import RelayDiagram from './RelayDiagram.jsx'
import { RULES } from './relayData.js'

const RULE_ICONS = { chainRule: PlaneTakeoff, overrideRule: Undo2 }

/** Dark side of the auth screens, joined to the form like the stub of a boarding pass. */
export default function FlightDeckPanel() {
  // Shared by the diagram and the cards. The pointer wins over the keyboard focus.
  const [hoveredId, setHoveredId] = useState(null)
  const [focusedId, setFocusedId] = useState(null)

  return (
    <aside className="flight-deck relative order-1 flex flex-col overflow-hidden px-5 py-6 sm:px-10 lg:sticky lg:top-0 lg:order-2 lg:h-dvh lg:min-h-[40rem] lg:px-14 lg:py-7 lg:short:py-5">
      {/* Perforation between the form and the stub */}
      <div aria-hidden="true" className="absolute inset-x-6 bottom-0 border-b-2 border-dashed border-white/25 lg:inset-x-auto lg:inset-y-8 lg:start-5 lg:border-s-2 lg:border-b-0" />
      <div aria-hidden="true" className="absolute -start-3.5 -bottom-3.5 size-7 rounded-full bg-canvas" />
      <div aria-hidden="true" className="absolute -end-3.5 -bottom-3.5 size-7 rounded-full bg-canvas lg:-start-3.5 lg:end-auto lg:-top-3.5 lg:bottom-auto" />

      <div className="relative flex items-center gap-3 lg:hidden">
        <AirFlowEmblem className="size-10" />
        <span className="text-lg font-semibold" dir="ltr">{BRAND_NAME}</span>
      </div>

      <div className="relative hidden min-h-0 flex-1 pb-4 lg:block">
        <RelayDiagram activeId={hoveredId ?? focusedId} onHover={setHoveredId} onFocus={setFocusedId} />
      </div>

      <div className="relative mt-7 max-w-3xl lg:mt-3 lg:short:mt-1">
        <p className="text-[clamp(1.6rem,3.1vw,2.9rem)] leading-[1.25] font-semibold text-balance lg:short:text-[1.7rem]">
          הקול שלך מגיע ליעד, גם כשהמשמרת שלך באוויר.
        </p>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-pretty text-white/75 lg:text-lg lg:short:mt-2 lg:short:text-base">
          בדמוקרטיה נזילה מצביעים באופן אישי, או בוחרים נציג שסומכים עליו כדי שיצביע בשמך.
        </p>
      </div>

      <dl className="relative mt-5 hidden gap-4 lg:grid lg:grid-cols-2 lg:short:mt-4">
        {RULES.map(({ id, title, cardText }) => {
          const Icon = RULE_ICONS[id]
          return (
            <motion.div
              key={id}
              onPointerEnter={() => setHoveredId(id)}
              onPointerLeave={() => setHoveredId(null)}
              whileHover={{ y: -4 }}
              transition={springs.press}
              className="glass-dark group relative overflow-hidden rounded-2xl px-6 py-5 short:px-5 short:py-3.5 transition-[border-color] duration-200 hover:border-sky-bright/60"
            >
              <span aria-hidden="true" className="glass-sheen" />
              <dt className="relative flex items-center gap-2.5 font-semibold">
                <Icon aria-hidden="true" className="size-5 text-sky-bright" />
                {title}
              </dt>
              <dd className="relative mt-2.5 leading-[1.7] text-pretty text-white/75 short:mt-1 short:text-sm">{cardText}</dd>
            </motion.div>
          )
        })}
      </dl>
    </aside>
  )
}
