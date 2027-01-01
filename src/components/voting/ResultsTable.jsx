import { cn } from '../../utils/cn.js'
import AnimatedNumber from '../ui/AnimatedNumber.jsx'
import HelpTip from '../ui/HelpTip.jsx'

/** A dash where the number has no meaning: a vote that is not counted came from nobody. */
function Count({ value }) {
  return value === null ? '—' : <AnimatedNumber value={value} />
}

/** The exact numbers behind the chart. Pointing at a row highlights its slice, and the other way round. */
export default function ResultsTable({ results, highlighted, getHighlightProps }) {
  return (
    <table className="w-full text-start">
      <thead className="text-sm text-ink-muted">
        <tr>
          <th scope="col"><span className="sr-only">אפשרות</span></th>
          <th scope="col" className="px-1 pb-2 text-start align-bottom font-medium sm:px-2">בעצמם</th>
          <th scope="col" className="px-1 pb-2 text-start align-bottom font-medium sm:px-2">
            <span className="flex items-end gap-1.5">
              דרך האצלה
              <HelpTip label="דרך האצלה">קולות של עובדי AirFlow שזרמו לצד זה דרך נציג או שרשרת האצלה.</HelpTip>
            </span>
          </th>
          <th scope="col" className="px-1 pb-2 text-start align-bottom font-medium sm:px-2">סך הכול</th>
          <th scope="col"><span className="sr-only">אחוז מעובדי AirFlow</span></th>
        </tr>
      </thead>
      <tbody>
        {results.rows.map(({ key, label, dot, direct, delegated, count, percent }) => (
          <tr
            key={key}
            data-row={key}
            data-highlighted={highlighted === key || undefined}
            className={cn('h-12 cursor-default border-t border-hairline transition-colors duration-180', highlighted === key && 'bg-ink/5')}
            {...getHighlightProps(key)}
          >
            <th scope="row" className="px-1 text-start font-medium whitespace-nowrap max-[380px]:whitespace-normal sm:px-2">
              <span aria-hidden="true" className={cn('me-2 inline-block size-3 rounded-sm', dot)} />
              {label}
            </th>
            <td className="px-1 sm:px-2"><Count value={direct} /></td>
            <td className="px-1 sm:px-2"><Count value={delegated} /></td>
            <td className="px-1 text-lg font-semibold sm:px-2"><AnimatedNumber value={count} /></td>
            <td className="pe-1 text-end text-ink-muted max-sm:text-sm sm:pe-2"><AnimatedNumber value={percent} />%</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
