import { useState } from 'react'
import axios from 'axios'
import Login from './Login.jsx'
import Dashboard from './Dashboard.jsx'

const server = axios.create({ baseURL: 'http://localhost:8080', timeout: 5000 })

export default function App() {
  const [showDashboard, setShowDashboard] = useState(false)
  const [team, setTeam] = useState(null)
  const [loading, setLoading] = useState(false)

  async function loadTeam() {
    setLoading(true)
    try {
      const info = await server.get('/get-system-info')
      const members = await server.get('/get-team-members')
      if (info.data.success && members.data.success) {
        setTeam({ name: info.data.teamName, members: members.data.teamMembers })
      } else {
        setTeam(null)
      }
    } catch {
      setTeam(null)
    } finally {
      setLoading(false)
    }
  }

  function togglePage() {
    if (!showDashboard && !loading) {
      loadTeam()
    }
    setShowDashboard(!showDashboard)
  }

  return (
    <main>
      <header>
        <img src="/ballot.svg" alt="" width="38" height="38" />
        דמוקרטיה נזילה
      </header>

      {showDashboard
        ? <Dashboard team={team} loading={loading} onRetry={loadTeam} />
        : <Login />}

      <button type="button" onClick={togglePage}>
        {showDashboard ? 'חזרה למסך ההתחברות' : 'מעבר ללוח הבקרה'}
      </button>
    </main>
  )
}
