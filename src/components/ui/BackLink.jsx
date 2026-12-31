import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getButtonClass } from './Button.jsx'

/** The quiet link above a page. The negative margin lines its text up with the page, and not its hover surface. */
export default function BackLink({ to, children }) {
  return (
    <Link to={to} className={getButtonClass('ghost', '-ms-2.5 mb-4 h-11 px-2.5')}>
      <ArrowRight aria-hidden="true" className="size-4.5" />
      {children}
    </Link>
  )
}
