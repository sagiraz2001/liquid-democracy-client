import { motion } from 'framer-motion'
import { BRAND_NAME } from '../../constants/brand.js'
import AirFlowEmblem from '../brand/AirFlowEmblem.jsx'
import Button from './Button.jsx'

/** Full-screen state shown until /auth/me answers. With `error` it offers a retry. */
export default function LoadingScreen({ error, onRetry }) {
  return (
    <div className="flight-deck grid min-h-dvh place-items-center p-6 text-center">
      <div className="flex flex-col items-center gap-7">
        <motion.div
          animate={error ? { y: 0 } : { y: [0, -7, 0] }}
          transition={error ? undefined : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        >
          <AirFlowEmblem className="size-24" />
        </motion.div>
        {/* Horizon line */}
        <div className="h-px w-56 overflow-hidden bg-white/15">
          {!error && (
            <motion.div
              className="h-full w-1/3 bg-sky-bright"
              animate={{ x: ['300%', '-100%'] }}
              transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
        </div>
        {error ? (
          <div role="alert" className="flex max-w-sm flex-col items-center gap-5">
            <p className="text-lg">{error}</p>
            <Button variant="secondary" onClick={onRetry}>ניסיון נוסף</Button>
          </div>
        ) : (
          <p role="status" className="text-white/75">טוענים את {BRAND_NAME}…</p>
        )}
      </div>
    </div>
  )
}
