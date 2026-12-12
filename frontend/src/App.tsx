import Login from './pages/login'
import Register from './pages/registration'
import { useState } from 'react'
import { useAuth } from './context/AuthContext'
import Home from './pages/home'

export type Page = 'home' | 'login' | 'register'

function App() {
  const { user, loading } = useAuth()
  const [page, setPage] = useState<Page>('home')

  if (loading) {
    return null
  }
  if (!user && page === 'login') {
    return <Login onNavigate={setPage}/>
  }
  if (!user && page === 'register') {
    return <Register onNavigate={setPage}/>
  }

  return <Home onNavigate={setPage} />
}

export default App
