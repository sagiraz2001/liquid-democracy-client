import { ShieldCheck } from 'lucide-react'
import { isRecaptchaEnabled } from '../utils/recaptcha.js'

const LINK_CLASS = 'underline underline-offset-2 hover:text-ink hover:decoration-2'

/** Google requires this notice, with both links, because its floating badge is hidden. */
export default function RecaptchaNotice() {
  if (!isRecaptchaEnabled()) {
    return null
  }
  return (
    <p className="mt-4 flex items-start gap-1.5 text-xs short:mt-3 text-ink-muted">
      <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-emerald" />
      <span>
        מוגן ע״י Google reCAPTCHA, בכפוף ל
        <a className={LINK_CLASS} href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">מדיניות הפרטיות</a>
        {' '}ול
        <a className={LINK_CLASS} href="https://policies.google.com/terms" target="_blank" rel="noreferrer">תנאי השימוש</a>
        {' '}של Google.
      </span>
    </p>
  )
}
