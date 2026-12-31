import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { ApiError } from '../../api/apiClient.js'
import { ERROR_CODES, getErrorMessage } from '../../constants/errorCodes.js'
import { getTopicLabel } from '../../constants/proposals.js'
import { formatDateTime } from '../../utils/dateFormat.js'
import Button from '../ui/Button.jsx'
import FormError from '../ui/FormError.jsx'
import Modal from '../ui/Modal.jsx'

/**
 * The last look before publishing, because a published proposal can never change.
 * `summary` has the texts and times to show. `onPublish` sends the request and may throw an ApiError.
 */
export default function PublishDialog({ open, onOpenChange, summary, onPublish }) {
  const [error, setError] = useState(null)
  const [isPublishing, setIsPublishing] = useState(false)
  const publishLock = useRef(false) // Blocks a second click before React re-renders the button.
  // No answer does not mean "not published": sending again could publish the proposal twice.
  const isUnknownResult = error?.code === null

  function handleOpenChange(isOpen) {
    if (publishLock.current) return
    setError(null)
    onOpenChange(isOpen)
  }

  async function publish() {
    if (publishLock.current) return
    publishLock.current = true
    setIsPublishing(true)
    setError(null)
    try {
      await onPublish()
    } catch (publishError) {
      setError(publishError instanceof ApiError
        ? publishError
        : new ApiError(ERROR_CODES.INTERNAL, getErrorMessage(ERROR_CODES.INTERNAL)))
    } finally {
      publishLock.current = false
      setIsPublishing(false)
    }
  }

  const rows = [
    { label: 'נושא', value: getTopicLabel(summary.topic) },
    { label: 'פתיחה', value: summary.isOpenNow ? 'מיד עם הפרסום' : formatDateTime(summary.opensAt) },
    { label: 'סגירה', value: formatDateTime(summary.closesAt) },
  ]

  return (
    <Modal
      open={open} onOpenChange={handleOpenChange} className="max-w-lg"
      title="לפרסם את ההצעה?" description="ההצעה תוצג לכל עובדי AirFlow."
    >
      <div className="rounded-2xl border border-hairline bg-porcelain p-4">
        <p className="font-semibold wrap-anywhere"><bdi>{summary.title}</bdi></p>
        <p className="mt-1 line-clamp-3 text-sm leading-relaxed wrap-anywhere whitespace-pre-line text-ink-muted">{summary.description}</p>
        <dl className="mt-4 space-y-1.5 border-t border-hairline pt-3 text-sm">
          {rows.map(({ label, value }) => (
            <div key={label} className="flex justify-between gap-4">
              <dt className="text-ink-muted">{label}</dt>
              <dd className="font-medium tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="mt-4 flex gap-2 rounded-xl border border-amber/30 bg-amber/8 px-3.5 py-3 text-sm leading-relaxed">
        <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-ink" />
        אחרי הפרסום אי אפשר לערוך, למחוק, לסגור מוקדם או לשנות את המועדים.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button className="flex-1" loading={isPublishing} onClick={publish}>{isPublishing ? 'מפרסמים…' : 'פרסום ההצעה'}</Button>
        <Button variant="secondary" disabled={isPublishing} onClick={() => handleOpenChange(false)}>חזרה לעריכה</Button>
      </div>
      <FormError message={isUnknownResult ? 'לא התקבלה תשובה מהשרת, וייתכן שההצעה כבר פורסמה. כדאי לבדוק ברשימה לפני ניסיון נוסף.' : error?.message} />
      {isUnknownResult && (
        <Link to="/" target="_blank" className="mt-3 inline-block font-medium text-sky-ink underline underline-offset-4 hover:text-ink hover:decoration-2">
          בדיקה ברשימת ההצעות (בלשונית חדשה)
        </Link>
      )}
    </Modal>
  )
}
