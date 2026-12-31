import { useEffect, useState } from 'react'
import { teamApi } from '../api/apiClient.js'
import Alert from './ui/Alert.jsx'
import Button from './ui/Button.jsx'

async function fetchTeam() {
  const [info, members] = await Promise.all([teamApi.systemInfo(), teamApi.members()])
  return { name: info.teamName, members: members.teamMembers }
}

/** The development team, as the server reports it. A course requirement, kept small. */
export default function TeamStrip() {
  const [team, setTeam] = useState(null)
  const [error, setError] = useState('')

  async function loadTeam() {
    setError('')
    try {
      setTeam(await fetchTeam())
    } catch (loadError) {
      setError(loadError.message)
    }
  }

  useEffect(() => {
    loadTeam()
  }, [])

  if (error) {
    return (
      <Alert action={<Button variant="secondary" className="h-10" onClick={loadTeam}>טעינת הצוות מחדש</Button>}>
        פרטי הצוות לא נטענו. {error}
      </Alert>
    )
  }
  if (!team) {
    return (
      <div role="status" className="h-14 animate-pulse rounded-2xl border border-hairline bg-porcelain motion-reduce:animate-none">
        <span className="sr-only">טוענים את פרטי הצוות…</span>
      </div>
    )
  }
  return (
    <section aria-label="צוות הפיתוח" className="flex min-h-14 flex-col justify-center gap-y-2 rounded-2xl border border-hairline bg-porcelain px-5 py-3 text-sm wrap-anywhere sm:flex-row sm:items-center sm:justify-start">
      <p>
        <span className="text-ink-muted">שם קבוצה: </span>
        <bdi className="font-mono font-medium">{team.name}</bdi>
      </p>
      {/* The vertical divider is this border. On a phone the two parts are stacked instead. */}
      <p className="sm:ms-5 sm:border-s sm:border-hairline sm:ps-5">
        <span className="text-ink-muted">חברי הצוות: </span>
        {team.members.length === 0 && 'עדיין לא הוגדרו בשרת.'}
        {/* One <bdi> around the whole list, so English names and their commas read left to right. */}
        <bdi className="font-medium">{team.members.join(', ')}</bdi>
      </p>
    </section>
  )
}
