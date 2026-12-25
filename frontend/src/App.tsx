import Login from './pages/login'
import Register from './pages/registration'
import { useState } from 'react'
import { useAuth } from './context/AuthContext'
import Home from './pages/home'
import Workspace from './pages/workspace'

export type Page = 'home' | 'login' | 'register' | 'workspace'

function App() {
  const { user, loading } = useAuth()
  const [page, setPage] = useState<Page>(() =>
    new URLSearchParams(window.location.search).has('challenge') ? 'workspace' : 'home'
  )

  if (loading) {
    return null
  }
  if (!user && page === 'login') {
    return <Login onNavigate={setPage}/>
  }
  if (!user && page === 'register') {
    return <Register onNavigate={setPage}/>
  }
  if (page === 'workspace') {
    return (
      <Workspace
        onNavigate={setPage}
        userId={user?.id != null ? String(user.id) : 'guest'}
      />
    )
  }

  return <Home onNavigate={setPage} />
}

export default App
