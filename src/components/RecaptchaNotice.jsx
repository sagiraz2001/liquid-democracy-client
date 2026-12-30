import { ShieldCheck } from 'lucide-react'
import { isRecaptchaEnabled } from '../utils/recaptcha.js'

const LINK_CLASS = 'underline underline-offset-2 hover:text-ink'

/** Google requires this notice, with both links, because its floating badge is hidden. */
export default function RecaptchaNotice() {
  if (!isRecaptchaEnabled()) {
    return null
  }
  return (
    <p className="mt-6 flex items-start gap-2 text-sm text-ink-muted">
      <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald" />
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
