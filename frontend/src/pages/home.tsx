import {useState} from 'react'
import {useAuth} from '../context/AuthContext'
import type {Page} from '../App'
import '../styles/home.css'

interface HomeProps {
    onNavigate: (page: Page) => void
}

function Home({onNavigate}: HomeProps) {
    const {user,logout} = useAuth()
    const [loggingOut,setLoggingOut] = useState(false)

    async function handleLogout() {
        setLoggingOut(true)
        try {
            await logout()
            onNavigate('home')
        } catch {
            window.location.reload()
        } finally {
            setLoggingOut(false)
        }
    }

    return (
        <div className="home-page">
            <header className="home-header">
                <a
                    href="/"
                    className="brand"
                    onClick={e => {
                        e.preventDefault()
                        onNavigate('home')
                    }}
                >
                    <div className="brand-icon">S</div>
                    <span>SPOF</span>
                </a>

                <nav className="home-nav">
                    <a href="/challenges">Challenges</a>
                    <a href="/leaderboard">Leaderboard</a>
                    <a href="/about">About</a>
                </nav>

                <div className="header-actions">
                    {user ? (
                        <>
                            <span className="signin-link">{user.username}</span>
                            <button
                                type="button"
                                onClick={handleLogout}
                                disabled={loggingOut}
                                className="signup-link"
                            >
                                {loggingOut ? 'Signing out...' : 'Sign out'}
                            </button>
                        </>
                    ) : (
                        <>
                            <a
                                href="/login"
                                className="signin-link"
                                onClick={e => {
                                    e.preventDefault()
                                    onNavigate('login')
                                }}
                            >
                                Sign in
                            </a>
                            <a
                                href="/register"
                                className="signup-link"
                                onClick={e => {
                                    e.preventDefault()
                                    onNavigate('register')
                                }}
                            >
                                Sign up
                            </a>
                        </>
                    )}
                </div>
            </header>

            <main>
                {/*Hero section*/}
                <section className="hero">
                    <div className="hero-content">
                        <span className="hero-label">
                            SYSTEM DESIGN PLATFORM
                        </span>

                        <h1>
                            Learn System Design.
                            <span>Build Better Systems.</span>
                        </h1>

                        <p>
                            Take on practical system design challenges,
                            create architectures, and evaluate your decisions.
                            Learn by designing real-world systems.
                        </p>

                        <div className="hero-actions">
                            <a href="/challenges" className="primary-button">
                                Explore Challenges <span>→</span>
                            </a>

                            <a href="/about" className="secondary-button">
                                Learn More
                            </a>
                        </div>
                    </div>
                </section>

                {/*Platform activity*/}
                <section className="platform-section">

                  <div className="platform-heading">
                        <h2>Learn. Build. Compete.</h2>
                        <p>
                            Track your progress, solve challenges, and see
                            how you compare with other system designers.
                        </p>
                    </div>

                    <div className="platform-content">
                        {/*Platform statistics*/}
                        <div className="platform-stats">
                            <div className="stat-card">
                                <span className="stat-label">
                                    Solutions Submitted
                                </span>

                                <h3>--</h3>

                                <span className="stat-description">
                                    Architectures evaluated
                                </span>
                            </div>

                            <div className="stat-card">
                                <span className="stat-label">
                                    Challenges Available
                                </span>

                                <h3>--</h3>

                                <span className="stat-description">
                                    Problems to solve
                                </span>
                            </div>
                        </div>

                        {/*Leaderboard preview*/}
                        <div className="leaderboard-card">
                            <div className="leaderboard-heading">
                                <div>
                                    <span className="section-label">
                                        COMMUNITY
                                    </span>

                                    <h3>Leaderboard</h3>
                                </div>

                                <a href="/leaderboard">
                                    View all →
                                </a>
                            </div>

                            <div className="leaderboard-list">
                                <div className="leaderboard-row">
                                    <span className="rank">01</span>

                                    <div className="user-avatar">A</div>

                                    <span className="user-name">
                                        Sample User
                                    </span>

                                    <span className="user-points">
                                        -- pts
                                    </span>
                                </div>

                                <div className="leaderboard-row">
                                    <span className="rank">02</span>

                                    <div className="user-avatar">B</div>

                                    <span className="user-name">
                                        Sample User
                                    </span>

                                    <span className="user-points">
                                        -- pts
                                    </span>
                                </div>

                                <div className="leaderboard-row">
                                    <span className="rank">03</span>

                                    <div className="user-avatar">C</div>

                                    <span className="user-name">
                                        Sample User
                                    </span>

                                    <span className="user-points">
                                        -- pts
                                    </span>
                                </div>
                            </div>

                            <div className="leaderboard-footer">
                                Rankings will be based on challenge performance.
                            </div>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    )
}

export default Home
