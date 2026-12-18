import { useEffect, useState } from 'react'
import { getHealth, type Health } from './api/health'

type HealthState =
  | { kind: 'loading' }
  | { kind: 'loaded'; health: Health }
  | { kind: 'error'; message: string }

function App() {
  const [state, setState] = useState<HealthState>({ kind: 'loading' })

  useEffect(() => {
    getHealth()
      .then((health) => setState({ kind: 'loaded', health }))
      .catch((error: unknown) =>
        setState({ kind: 'error', message: error instanceof Error ? error.message : String(error) }),
      )
  }, [])

  return (
    <main className="app">
      <h1>Eneba marketplace</h1>
      <p>Project skeleton. Nothing to buy yet.</p>
      <p className="status">
        Backend:{' '}
        {state.kind === 'loading' && 'checking…'}
        {state.kind === 'loaded' && `${state.health.status} (database ${state.health.database})`}
        {state.kind === 'error' && `unreachable (${state.message})`}
      </p>
    </main>
  )
}

export default App
