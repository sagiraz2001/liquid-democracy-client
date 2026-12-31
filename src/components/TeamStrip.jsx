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
    <section aria-label="צוות הפיתוח" className="flex min-h-14 flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border border-hairline bg-porcelain px-5 py-3 text-sm">
      <p>
        <span className="text-ink-muted">צוות הפיתוח: </span>
        <bdi className="font-mono font-medium">{team.name}</bdi>
      </p>
      <ul className="flex flex-wrap gap-x-5 gap-y-1">
        {team.members.length === 0 && <li className="text-ink-muted">עדיין לא הוגדרו חברי צוות בשרת.</li>}
        {team.members.map((name) => <li key={name}><bdi className="font-medium">{name}</bdi></li>)}
      </ul>
    </section>
  )
}
