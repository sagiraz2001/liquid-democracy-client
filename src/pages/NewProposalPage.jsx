import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, CalendarClock, Tags } from 'lucide-react'
import { toast } from 'sonner'
import { proposalsApi } from '../api/apiClient.js'
import PublishDialog from '../components/proposals/PublishDialog.jsx'
import Card from '../components/ui/Card.jsx'
import ChoiceChips from '../components/ui/ChoiceChips.jsx'
import DropdownSelect from '../components/ui/DropdownSelect.jsx'
import HelpTip from '../components/ui/HelpTip.jsx'
import Input from '../components/ui/Input.jsx'
import { SmoothCollapse } from '../components/ui/MotionPrimitives.jsx'
import SubmitButton from '../components/ui/SubmitButton.jsx'
import TextArea from '../components/ui/TextArea.jsx'
import { TOPIC_LABELS, getTopicByLabel } from '../constants/proposals.js'
import { useForm } from '../hooks/useForm.js'
import { formatDateTime, toDateTimeInput } from '../utils/dateFormat.js'
import {
  CUSTOM_DURATION, DURATIONS, MAX_DATE_INPUT, MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH, OPEN_LATER, OPEN_NOW,
  cleanDescription, cleanTitle, getClosingTime, getOpeningTime, toProposalRequest, validateProposalForm,
} from '../utils/proposalValidation.js'
import { getServerTime, useServerNow } from '../utils/serverClock.js'

const EMPTY_FORM = {
  title: '', description: '', topic: '', openMode: OPEN_NOW, opensAt: '', duration: 'week', closesAt: '',
}
const OPEN_MODES = [
  { value: OPEN_NOW, label: 'מיד עם הפרסום' },
  { value: OPEN_LATER, label: 'במועד אחר' },
]
const DURATION_CHOICES = [...DURATIONS, { value: CUSTOM_DURATION, label: 'מועד אחר' }]

function Counter({ length, max }) {
  return <span className="font-mono text-xs tabular-nums" dir="ltr">{length}/{max}</span>
}

export default function NewProposalPage() {
  const navigate = useNavigate()
  const now = useServerNow() // Also re-checks every second that the chosen times have not passed.
  const [isConfirming, setIsConfirming] = useState(false)
  const { values, changeValues, setFieldTouched, getFieldProps, handleSubmit } = useForm({
    initialValues: EMPTY_FORM,
    validate: (currentValues) => validateProposalForm(currentValues, now),
    submit: () => setIsConfirming(true), // Nothing is sent before the confirmation.
  })
  const title = cleanTitle(values.title)
  const description = cleanDescription(values.description)
  const closingTime = getClosingTime(values, now)
  const topicField = getFieldProps('topic')

  function changeTopic(label) {
    changeValues({ topic: getTopicByLabel(label) })
    setFieldTouched('topic')
  }

  function changeOpenMode(openMode) {
    changeValues({ openMode })
    setFieldTouched('opensAt', false)
  }

  function changeDuration(duration) {
    // "Another time" starts from the time that was chosen until now.
    const start = duration === CUSTOM_DURATION && closingTime ? toDateTimeInput(closingTime) : values.closesAt
    changeValues({ duration, closesAt: start })
    setFieldTouched('closesAt', false)
  }

  async function publish() {
    const proposal = await proposalsApi.publish(toProposalRequest(values, getServerTime()))
    toast.success('ההצעה פורסמה.')
    // Replaces the form, so Back does not return to a proposal that was already published.
    navigate(`/proposals/${proposal.id}`, { replace: true })
  }

  return (
    <div className="mx-auto max-w-3xl px-3 pt-8 pb-16">
      <Link to="/" className="mb-4 inline-flex h-11 items-center gap-2 rounded-lg pe-3 font-medium text-ink-muted hover:text-ink">
        <ArrowRight aria-hidden="true" className="size-4.5" />
        חזרה להצעות
      </Link>
      <h1 className="text-3xl font-semibold">הצעה חדשה</h1>
      <p className="mt-1 mb-6 text-ink-muted">כל עובדי AirFlow יראו את ההצעה ואת שמכם.</p>

      <form onSubmit={handleSubmit} noValidate>
        <Card className="space-y-3 sm:p-8">
          <Input
            label="כותרת" autoComplete="off" placeholder="לדוגמה: הסעות למשמרות לילה"
            hint={<Counter length={title.length} max={MAX_TITLE_LENGTH} />} {...getFieldProps('title')}
          />
          <TextArea
            label="תיאור" placeholder="מה מציעים, לאילו צוותים זה יעזור, ומה ישתנה ביום העבודה"
            hint={<Counter length={description.length} max={MAX_DESCRIPTION_LENGTH} />} {...getFieldProps('description')}
          />
          <DropdownSelect
            label="נושא" icon={Tags} placeholder="בחירת נושא" options={Object.values(TOPIC_LABELS)}
            help={<HelpTip label="נושא">הנושא עוזר לעמיתים שלכם למצוא את ההצעה בסינון של הדף הראשי.</HelpTip>}
            name="topic" value={TOPIC_LABELS[values.topic] ?? ''} error={topicField.error} isValid={topicField.isValid}
            onChange={changeTopic} onBlur={topicField.onBlur}
          />

          <div className="border-t border-hairline pt-6">
            <ChoiceChips
              name="openMode" label="פתיחה" options={OPEN_MODES} value={values.openMode} onChange={changeOpenMode}
              help={<HelpTip label="פתיחה">עד מועד הפתיחה ההצעה מוצגת לכל העובדים כמתוכננת.</HelpTip>}
            />
            <SmoothCollapse open={values.openMode === OPEN_LATER}>
              <Input
                className="pt-4 sm:max-w-80" label="תאריך ושעת פתיחה" type="datetime-local" icon={CalendarClock}
                min={toDateTimeInput(now)} max={MAX_DATE_INPUT} {...getFieldProps('opensAt')}
              />
            </SmoothCollapse>
          </div>

          <div className="pt-3">
            <ChoiceChips
              name="duration" label="סגירה" options={DURATION_CHOICES} value={values.duration} onChange={changeDuration}
              help={<HelpTip label="סגירה">ההצעה נסגרת מעצמה במועד הזה. אפשר לבחור מדקה אחת ועד 365 ימים אחרי הפתיחה.</HelpTip>}
            />
            <SmoothCollapse open={values.duration === CUSTOM_DURATION}>
              <Input
                className="pt-4 sm:max-w-80" label="תאריך ושעת סגירה" type="datetime-local" icon={CalendarClock}
                min={toDateTimeInput(now)} max={MAX_DATE_INPUT} {...getFieldProps('closesAt')}
              />
            </SmoothCollapse>
            {values.duration !== CUSTOM_DURATION && (
              <p className="mt-3 text-sm text-ink-muted">
                {closingTime ? <>תיסגר ב־<span className="font-medium text-ink tabular-nums">{formatDateTime(closingTime)}</span></> : 'מועד הסגירה יוצג אחרי בחירת מועד הפתיחה.'}
              </p>
            )}
          </div>
        </Card>

        <SubmitButton className="mt-6 w-full sm:w-auto sm:px-10">המשך לאישור הפרסום</SubmitButton>
      </form>

      {/* Always rendered, so the dialog can animate out. */}
      <PublishDialog
        open={isConfirming} onOpenChange={setIsConfirming} onPublish={publish}
        summary={{
          title, description, topic: values.topic,
          isOpenNow: values.openMode === OPEN_NOW, opensAt: getOpeningTime(values, now) ?? now, closesAt: closingTime ?? now,
        }}
      />
    </div>
  )
}
