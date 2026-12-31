import { cn } from '../../utils/cn.js'
import AnimatedNumber from '../ui/AnimatedNumber.jsx'
import HelpTip from '../ui/HelpTip.jsx'

/** The exact numbers behind the chart. Pointing at a row highlights its slice, and the other way round. */
export default function ResultsTable({ results, highlighted, getHighlightProps }) {
  return (
    <table className="w-full text-start">
      <thead className="text-sm text-ink-muted">
        <tr>
          <th scope="col"><span className="sr-only">אפשרות</span></th>
          <th scope="col" className="px-2 pb-2 text-start font-medium">הצביעו בעצמם</th>
          <th scope="col" className="px-2 pb-2 text-start font-medium">
            <span className="flex items-center gap-1.5">
              סך הכול קולות
              <HelpTip label="סך הכול קולות">כולל הצבעות ישירות, ובהמשך יכלול גם קולות שהואצלו לנציגים ב-AirFlow.</HelpTip>
            </span>
          </th>
          <th scope="col"><span className="sr-only">אחוז מעובדי AirFlow</span></th>
        </tr>
      </thead>
      <tbody>
        {results.rows.map(({ key, label, dot, direct, count, percent }) => (
          <tr
            key={key}
            data-row={key}
            data-highlighted={highlighted === key || undefined}
            className={cn('h-12 cursor-default border-t border-hairline transition-colors duration-180', highlighted === key && 'bg-ink/5')}
            {...getHighlightProps(key)}
          >
            <th scope="row" className="ps-2 text-start font-medium whitespace-nowrap">
              <span aria-hidden="true" className={cn('me-2 inline-block size-3 rounded-sm', dot)} />
              {label}
            </th>
            <td className="px-2">{direct === null ? '—' : <AnimatedNumber value={direct} />}</td>
            <td className="px-2 text-lg font-semibold"><AnimatedNumber value={count} /></td>
            <td className="pe-2 text-end text-ink-muted"><AnimatedNumber value={percent} />%</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
