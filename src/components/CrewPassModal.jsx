import { BRAND_NAME } from '../constants/brand.js'
import AirFlowEmblem from './brand/AirFlowEmblem.jsx'
import Badge from './ui/Badge.jsx'
import Modal from './ui/Modal.jsx'

function PassRow({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-b border-ink/10 py-3.5 last:border-0">
      <dt className="shrink-0 text-ink-muted">{label}</dt>
      <dd className="min-w-0 text-end font-medium">{children}</dd>
    </div>
  )
}

export default function CrewPassModal({ user, open, onOpenChange }) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="כרטיס איש צוות"
      description="הפרטים שאיתם נרשמתם למערכת"
      hideHeader
      className="p-0"
      closeClassName="bg-white/12 text-white hover:bg-white/22"
    >
      <div className="flight-deck px-6 pt-6 pb-7">
        <div className="flex items-center gap-3">
          <AirFlowEmblem className="size-10" />
          <span dir="ltr" className="font-semibold">{BRAND_NAME}</span>
        </div>
        <p className="mt-7 text-3xl leading-tight font-semibold"><bdi>{user.fullName}</bdi></p>
      </div>

      {/* Perforation */}
      <div aria-hidden="true" className="relative">
        <div className="absolute inset-x-5 -top-3 border-t-2 border-dashed border-white/50" />
      </div>

      <dl className="px-6 py-3">
        <PassRow label="אימייל"><bdi>{user.email}</bdi></PassRow>
        <PassRow label="מחלקה"><bdi>{user.department ?? 'לא צוינה'}</bdi></PassRow>
        {/* Every account created through /auth/register belongs to the real community. */}
        <PassRow label="קהילה"><Badge tone="sky"><span>קהילת <bdi>{BRAND_NAME}</bdi></span></Badge></PassRow>
        <PassRow label="חיבור">
          <Badge tone="emerald">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald" />
            פעיל, בעוגיית HttpOnly
          </Badge>
        </PassRow>
      </dl>
    </Modal>
  )
}
