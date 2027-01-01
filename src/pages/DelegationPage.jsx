import { toast } from 'sonner'
import DelegatePickerCard from '../components/delegation/DelegatePickerCard.jsx'
import DelegationPageSkeleton from '../components/delegation/DelegationPageSkeleton.jsx'
import DelegationPowerCard from '../components/delegation/DelegationPowerCard.jsx'
import DelegationStatusCard from '../components/delegation/DelegationStatusCard.jsx'
import Alert from '../components/ui/Alert.jsx'
import Button from '../components/ui/Button.jsx'
import HelpTip from '../components/ui/HelpTip.jsx'
import { CrossFade } from '../components/ui/MotionPrimitives.jsx'
import { useDelegate } from '../hooks/useDelegate.js'
import { useDelegationStream } from '../hooks/useDelegationStream.js'
import { TRANSITIONS } from '../motion/tokens.js'

/** "האצלת קול": who represents me, who chose me, and the list to choose from. */
export default function DelegationPage() {
  // The page owns the delegations. My own changes and live updates meet in applyState.
  const { mine, people, isLive, applyState, reload } = useDelegationStream()
  const choice = useDelegate(applyState, reload)
  const isFirstLoad = (!mine.data && mine.isLoading) || (!people.data && people.isLoading)
  const error = mine.error ?? people.error

  async function handleChoose(candidate) {
    const isSaved = await choice.choose(candidate)
    if (isSaved) toast.success(`הנציג שלך עודכן: ${candidate.fullName}`)
    return isSaved
  }

  async function handleCancel() {
    if (await choice.cancel()) toast.success('ההאצלה בוטלה. מעכשיו הקול שלך בידיים שלך.')
  }

  function retry() {
    if (mine.error) mine.retry()
    if (people.error) people.retry()
  }

  return (
    <div className="mx-auto max-w-6xl px-3 pt-8 pb-16">
      <div className="mb-7 px-1">
        <div className="flex items-center gap-2.5">
          <h1 className="text-[clamp(1.7rem,3.4vw,2.5rem)] leading-tight font-semibold">האצלת קול</h1>
          <HelpTip label="האצלת קול">
            הנציג שבחרת מצביע גם בשמך. אם הוא לא הצביע, הקול עובר לנציג שלו, וכן הלאה. הצבעה אישית שלך תמיד גוברת, בהצעה שבה הצבעת בלבד.
          </HelpTip>
        </div>
        <p className="mt-2 max-w-[68ch] text-lg leading-relaxed text-ink-muted">
          בחרו עובד AirFlow שאתם סומכים עליו שייצג אתכם בשגרה — ותמיד תוכלו להצביע בעצמכם בכל הצעה שחשובה לכם.
        </p>
      </div>

      {error && !isFirstLoad && (
        <Alert className="mb-6" action={<Button variant="secondary" className="h-10" onClick={retry}>נסו שוב</Button>}>
          {mine.data && people.data ? 'הנתונים לא התעדכנו.' : 'הנתונים לא נטענו.'} {error.message}
        </Alert>
      )}
      {/* The real cards take the place of their shapes in one fade. */}
      <CrossFade id={isFirstLoad ? 'loading' : 'loaded'} freeSpace transition={TRANSITIONS.page}>
        {isFirstLoad ? <DelegationPageSkeleton /> : (
          <div className="grid gap-6 lg:grid-cols-2 *:min-w-0">
            {mine.data && (
              <>
                <DelegationStatusCard
                  delegate={mine.data.delegate}
                  outgoingChain={mine.data.outgoingChain}
                  error={choice.error && !choice.error.candidate ? choice.error.message : ''}
                  isCancelling={choice.pending === 'CANCEL'}
                  isLocked={choice.pending !== null}
                  onCancel={handleCancel}
                />
                <DelegationPowerCard incoming={mine.data.incoming} isLive={isLive} />
              </>
            )}
            {mine.data && people.data && (
              <div className="lg:col-span-2">
                <DelegatePickerCard people={people.data} delegate={mine.data.delegate} choice={choice} onChoose={handleChoose} />
              </div>
            )}
          </div>
        )}
      </CrossFade>
    </div>
  )
}
