import {useState,type FormEvent} from 'react'
import {useAuth} from '../context/AuthContext'
import {ApiError} from '../lib/api'
import type {Page} from '../App'
import '../styles/login.css'

interface LoginProps {
    onNavigate: (page: Page) => void
}

function extractFieldErrors(errors?: Record<string,string[]>): Record<string,string> {
    if (!errors) return {}
    const mapped: Record<string,string> = {}
    for (const [key,messages] of Object.entries(errors)) {
        if (messages.length > 0) {
            mapped[key] = messages[0]
        }
    }
    return mapped
}

function Login({onNavigate}: LoginProps) {
    const {login} = useAuth()
    const [showPassword,setShowPassword] = useState(false)
    const [formError,setFormError] = useState<string | null>(null)
    const [fieldErrors,setFieldErrors] = useState<Record<string,string>>({})
    const [submitting,setSubmitting] = useState(false)

    function clearFieldError(field: string) {
        if (fieldErrors[field]) {
            setFieldErrors(prev => {
                const next = {...prev}
                delete next[field]
                return next
            })
        }
        if (formError) {
            setFormError(null)
        }
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        setFormError(null)
        setFieldErrors({})

        const formData = new FormData(event.currentTarget)
        const email = String(formData.get('email') ?? '').trim()
        const password = String(formData.get('password') ?? '')

        setSubmitting(true)

        try {
            await login(email,password)
            onNavigate('home')
        } catch (err) {
            if (err instanceof ApiError) {
                if (err.status === 429) {
                    setFormError('Too many sign-in attempts. Please wait a minute and try again.')
                } else {
                    const nextFieldErrors = extractFieldErrors(err.errors)
                    if (Object.keys(nextFieldErrors).length > 0) {
                        setFieldErrors(nextFieldErrors)
                    } else {
                        setFormError(err.message)
                    }
                }
            } else {
                setFormError('Unable to sign in. Please check your connection and try again.')
            }
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div className="login-page">
            <header className="login-header">
                <div className="brand">
                    <div className="brand-icon" aria-hidden="true">S</div>
                    <span>SPOF</span>
                </div>
            </header>

            <main className="login-main">
                <section className="login-card">
                    <div className="status-indicators" aria-hidden="true">
                        <span className="indicator red" />
                        <span className="indicator yellow" />
                        <span className="indicator green" />
                    </div>

                    <div className="login-heading">
                        <h1>Sign in to your account</h1>
                        <p>Welcome back! Please enter your details.</p>
                    </div>

                    {formError && (
                        <p className="form-error" role="alert">
                            {formError}
                        </p>
                    )}

                    <form onSubmit={handleSubmit}>
                        <div className="form-group">
                            <label htmlFor="email">Email address</label>
                            <input
                                type="email"
                                id="email"
                                name="email"
                                placeholder="name@example.com"
                                autoComplete="email"
                                autoCapitalize="none"
                                spellCheck={false}
                                className={fieldErrors.email ? 'input-error' : undefined}
                                aria-invalid={Boolean(fieldErrors.email)}
                                aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                                onChange={() => clearFieldError('email')}
                                required
                            />
                            {fieldErrors.email && (
                                <span id="email-error" className="field-error" role="alert">
                                    {fieldErrors.email}
                                </span>
                            )}
                        </div>

                        <div className="form-group">
                            <div className="password-label">
                                <label htmlFor="password">Password</label>
                                <a href="/forgot-password">
                                    Forgot password?
                                </a>
                            </div>

                            <div className="password-input">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    id="password"
                                    name="password"
                                    placeholder="Enter your password"
                                    autoComplete="current-password"
                                    className={fieldErrors.password ? 'input-error' : undefined}
                                    aria-invalid={Boolean(fieldErrors.password)}
                                    aria-describedby={fieldErrors.password ? 'password-error' : undefined}
                                    onChange={() => clearFieldError('password')}
                                    required
                                />

                                <button
                                    type="button"
                                    onClick={() =>
                                        setShowPassword(current => !current)
                                    }
                                    aria-label={
                                        showPassword
                                            ? 'Hide password'
                                            : 'Show password'
                                    }
                                    aria-controls="password"
                                    aria-pressed={showPassword}
                                >
                                    {showPassword ? 'Hide' : 'Show'}
                                </button>
                            </div>
                            {fieldErrors.password && (
                                <span id="password-error" className="field-error" role="alert">
                                    {fieldErrors.password}
                                </span>
                            )}
                        </div>

                        <div className="remember-me">
                            <label>
                                <input
                                    type="checkbox"
                                    name="rememberMe"
                                />
                                <span>Remember me</span>
                            </label>
                        </div>

                        <button
                            type="submit"
                            className="signin-button"
                            disabled={submitting}
                        >
                            <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
                            <span aria-hidden="true">→</span>
                        </button>

                    </form>

                    <div className="divider">
                        <span>or continue with</span>
                    </div>

                    <div className="social-login">
                        <button type="button">GitHub</button>
                        <button type="button">Google</button>
                    </div>

                    <div className="register-prompt">
                        Don't have an account?
                        <a
                            href="/register"
                            onClick={e => {
                                e.preventDefault()
                                onNavigate('register')
                            }}
                        >
                            {' '}Sign up
                        </a>
                    </div>

                </section>
            </main>
        </div>
    )
}

export default Login
