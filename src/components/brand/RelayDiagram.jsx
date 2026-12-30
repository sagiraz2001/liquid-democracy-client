import { AnimatePresence, motion } from 'framer-motion'
import FlightCorridor from './FlightCorridor.jsx'
import { findHighlight } from './relayData.js'

const INSTRUCTION = 'רחפו או הקישו על נקודה כדי לעקוב אחר מסלול הקול'

/** The interactive chart, and a fixed-size caption that explains what is highlighted. */
export default function RelayDiagram({ activeId, onHover, onFocus }) {
  const text = findHighlight(activeId)?.text ?? INSTRUCTION

  return (
    <div className="flex h-full min-h-0 flex-col items-center gap-6 short:gap-3">
      <div className="flex min-h-0 w-full flex-1 items-center">
        <FlightCorridor className="h-[79%]" activeId={activeId} onHover={onHover} onFocus={onFocus} />
      </div>
      {/* Hidden from screen readers: each waypoint already carries the same text as its name. */}
      <div aria-hidden="true" data-testid="relay-caption" className="grid h-14 w-full max-w-lg shrink-0 place-items-center px-7 text-center text-base leading-snug font-medium text-white/90">
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={text}
            className="text-balance"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.09 }}
          >
            <span aria-hidden="true" className="me-2 inline-block size-1.5 rounded-full bg-sky-bright align-middle" />
            {text}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  )
}
