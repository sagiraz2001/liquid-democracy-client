export default function Dashboard({ team, loading, onRetry }) {
  return (
    <section>
      <h1>לוח הבקרה</h1>
      {loading ? (
        <p role="status">טוענים את פרטי הצוות…</p>
      ) : team ? (
        <>
          <p>שם הצוות <strong><bdi>{team.name}</bdi></strong></p>
          <h2>חברי הצוות</h2>
          <ul>
            {team.members.map((name, index) => (
              <li key={index}>
                <span aria-hidden="true">{name.charAt(0)}</span>
                <bdi>{name}</bdi>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p role="alert">טעינת פרטי הצוות נכשלה. ודאו שהשרת פועל בכתובת <bdi>localhost:8080</bdi> ונסו שוב.</p>
          <button type="button" className="retry" onClick={onRetry}>ניסיון נוסף</button>
        </>
      )}
    </section>
  )
}
