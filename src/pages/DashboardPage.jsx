import { useEffect, useState } from 'react'
import { RadioTower, UsersRound } from 'lucide-react'
import { teamApi } from '../api/apiClient.js'
import FlightCorridor from '../components/brand/FlightCorridor.jsx'
import Alert from '../components/ui/Alert.jsx'
import Badge from '../components/ui/Badge.jsx'
import Button from '../components/ui/Button.jsx'
import Card from '../components/ui/Card.jsx'
import { StaggerContainer, StaggerItem } from '../components/ui/MotionPrimitives.jsx'
import { useAuth } from '../context/AuthContext.jsx'

async function fetchTeam() {
  const [info, members] = await Promise.all([teamApi.systemInfo(), teamApi.members()])
  return { name: info.teamName, members: members.teamMembers }
}

export default function DashboardPage() {
  const { user } = useAuth()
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

  return (
    <div className="mx-auto max-w-6xl px-3 pt-8 pb-16">
      <div className="flight-deck relative overflow-hidden rounded-3xl px-6 py-10 sm:px-10 sm:py-14">
        <div className="absolute inset-y-0 end-0 hidden w-1/2 md:block">
          <FlightCorridor showLabels={false} />
        </div>
        <div className="relative md:max-w-[52%]">
          <h1 className="text-[clamp(1.9rem,4vw,3rem)] leading-tight font-semibold">
            שלום, <bdi>{user?.fullName}</bdi>
          </h1>
          <p className="mt-3 text-lg leading-relaxed text-white/75">
            החשבון שלכם מוכן. כאן יופיעו ההצעות של הקהילה כשייפתחו להצבעה.
          </p>
        </div>
      </div>

      <div className="mt-6">
        {error ? (
          <Alert action={<Button variant="secondary" className="h-10" onClick={loadTeam}>ניסיון נוסף</Button>}>
            פרטי הצוות לא נטענו. {error}
          </Alert>
        ) : !team ? (
          <div role="status" className="grid gap-6 md:grid-cols-[2fr_3fr]">
            <span className="sr-only">טוענים את פרטי הצוות…</span>
            <div className="h-44 animate-pulse motion-reduce:animate-none rounded-2xl border border-hairline bg-porcelain" />
            <div className="h-44 animate-pulse motion-reduce:animate-none rounded-2xl border border-hairline bg-porcelain" />
          </div>
        ) : (
          <StaggerContainer className="grid gap-6 md:grid-cols-[2fr_3fr]">
            <StaggerItem>
              <Card title="צוות הפיתוח" icon={RadioTower} className="h-full">
                <p className="font-mono text-2xl font-medium"><bdi>{team.name}</bdi></p>
                <Badge tone="emerald" className="mt-4">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald" />
                  השרת מחובר
                </Badge>
              </Card>
            </StaggerItem>
            <StaggerItem>
              <Card title="חברי הצוות" icon={UsersRound} className="h-full">
                {team.members.length === 0 && <p className="text-ink-muted">עדיין לא הוגדרו חברי צוות בשרת.</p>}
                <ul className="divide-y divide-hairline">
                  {team.members.map((name) => (
                    <li key={name} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                      <span aria-hidden="true" className="grid size-10 place-items-center rounded-lg bg-ink font-mono text-sm font-medium text-white">
                        {name.charAt(0)}
                      </span>
                      <bdi className="text-lg font-medium">{name}</bdi>
                    </li>
                  ))}
                </ul>
              </Card>
            </StaggerItem>
          </StaggerContainer>
        )}
      </div>
    </div>
  )
}
