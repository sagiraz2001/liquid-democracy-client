import { useState } from 'react'
import { motion } from 'framer-motion'
import { PlaneTakeoff, Undo2 } from 'lucide-react'
import { BRAND_NAME, BRAND_SUBTITLE } from '../../constants/brand.js'
import { TRANSITIONS } from '../../motion/tokens.js'
import AirFlowEmblem from './AirFlowEmblem.jsx'
import RelayDiagram from './RelayDiagram.jsx'
import { RULES } from './relayData.js'

const CARD_VARIANTS = { rest: { y: 0 }, lifted: { y: -4 } }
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
        <div>
          <p className="text-lg leading-tight font-semibold"><bdi>{BRAND_NAME}</bdi></p>
          <p className="text-sm text-white/75">{BRAND_SUBTITLE}</p>
        </div>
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

      <div className="relative mt-5 hidden gap-4 lg:grid lg:grid-cols-2 lg:short:mt-4">
        {RULES.map(({ id, title, cardText }) => {
          const Icon = RULE_ICONS[id]
          return (
            // The outer box stays still and catches the pointer. If it moved too, a pointer on its
            // edge would keep entering and leaving, and the card would shake.
            <motion.div
              key={id}
              initial="rest"
              whileHover="lifted"
              onPointerEnter={() => setHoveredId(id)}
              onPointerLeave={() => setHoveredId(null)}
              className="group grid"
            >
              <motion.div
                variants={CARD_VARIANTS}
                transition={TRANSITIONS.press}
                className="relative overflow-hidden rounded-2xl border border-white/14 bg-ink/78 px-6 py-5 shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_18px_44px_-16px_rgb(0_0_0/0.55)] transition-[border-color] duration-200 group-hover:border-sky-bright/60 short:px-5 short:py-3.5"
              >
                <span aria-hidden="true" className="glass-sheen" />
                <p className="relative flex items-center gap-2.5 font-semibold">
                  <Icon aria-hidden="true" className="size-5 text-sky-bright" />
                  {title}
                </p>
                <p className="relative mt-2.5 leading-[1.7] text-pretty text-white/75 short:mt-1 short:text-sm">{cardText}</p>
              </motion.div>
            </motion.div>
          )
        })}
      </div>
    </aside>
  )
}
