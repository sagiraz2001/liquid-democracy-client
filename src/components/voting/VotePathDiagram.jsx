import { VOTES } from '../../constants/votes.js'
import { cn } from '../../utils/cn.js'
import HelpTip from '../ui/HelpTip.jsx'

/** What one member did, in the words under the name. `choice` is known only for me and for the member who decides. */
function getCaption({ role, choice }, isClosed) {
  if (role === 'YOU') return choice ? `הצבעת ${VOTES[choice].label}` : 'הקול שלך'
  if (role === 'DECIDED') return `הצביע/ה ${VOTES[choice].label}`
  if (role === 'BYPASSED') return 'נעקף/ה בהצעה זו'
  if (role === 'FORWARDED') return 'לא הצביע/ה, הקול ממשיך'
  return isClosed ? 'לא הצביע/ה' : 'טרם הצביע/ה'
}

/** Read-only, so a node is flat. The dashed one is a member that the vote never reached. */
function getNodeClass({ role, choice }) {
  // An outline and not a border, so every node has the same height.
  if (role === 'BYPASSED') return 'outline-1 -outline-offset-1 outline-dashed outline-field/60 text-ink-muted'
  if (choice === 'FOR') return 'bg-emerald/10 text-emerald-ink'
  if (choice === 'AGAINST') return 'bg-rose/8 text-rose'
  return role === 'FORWARDED' ? 'bg-sky/8 text-sky-ink' : 'bg-ink/5 text-ink'
}

/** An arrow to the next member: to the left on a wide screen, and down on a phone. */
function Arrow({ isDashed }) {
  return (
    <svg
      viewBox="0 0 28 12" aria-hidden="true" data-arrow={isDashed ? 'dashed' : 'solid'}
      className="h-3 w-7 shrink-0 self-center fill-none stroke-field stroke-[1.5] max-sm:my-2 max-sm:-rotate-90"
      strokeLinecap="round" strokeLinejoin="round"
    >
      <path d="M27 6H2" strokeDasharray={isDashed ? '4 4' : undefined} />
      <path d="M6.5 1.5 2 6l4.5 4.5" />
    </svg>
  )
}

/**
 * "המסלול של הקול שלי": from me, through my delegates, to the member whose vote counts for me.
 * `path` is the server's answer. The diagram adds nothing to it, and never shows an email.
 */
export default function VotePathDiagram({ path, isClosed }) {
  return (
    <div data-vote-path>
      <h3 className="flex items-center gap-1.5 text-sm font-medium text-ink-muted">
        המסלול של הקול שלי
        <HelpTip label="המסלול של הקול שלי">
          כשלא הצבעת בעצמך, הקול עובר לנציג שלך, ואם גם הוא לא הצביע, לנציג שלו. הקול נספר אצל הראשון בשרשרת שהצביע.
        </HelpTip>
      </h3>
      <ol aria-label="המסלול של הקול שלי" className="mt-2.5 flex cursor-default flex-col sm:flex-row sm:flex-wrap sm:gap-y-3">
        {path.map((step, index) => (
          <li key={step.userId} data-role={step.role} className="flex flex-col sm:flex-row">
            {index > 0 && <span className="grid place-items-center sm:px-2"><Arrow isDashed={step.role === 'BYPASSED'} /></span>}
            <div className={cn('flex items-baseline justify-between gap-x-3 rounded-xl px-3.5 py-2 sm:block', getNodeClass(step))}>
              <p className="flex items-center gap-2 font-semibold">
                {step.choice && <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', VOTES[step.choice].dot)} />}
                <bdi>{step.role === 'YOU' ? 'אתה' : step.fullName}</bdi>
              </p>
              <p className="text-sm">{getCaption(step, isClosed)}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
