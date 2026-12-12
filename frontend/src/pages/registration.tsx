import {useState,type FormEvent} from 'react'
import {useAuth} from '../context/AuthContext'
import {ApiError} from '../lib/api'
import type {Page} from '../App'
import '../styles/registration.css'

interface RegisterProps {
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

function Register({onNavigate}: RegisterProps) {
    const {register} = useAuth()
    const [showPassword,setShowPassword] = useState(false)
    const [showConfirmation,setShowConfirmation] = useState(false)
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

        const form = event.currentTarget
        const formData = new FormData(form)

        const username = String(formData.get('username') ?? '').trim()
        const email = String(formData.get('email') ?? '').trim()
        const password = String(formData.get('password') ?? '')
        const confirmation = String(formData.get('password_confirmation') ?? '')

        const confirmationInput = form.elements.namedItem(
            'password_confirmation'
        ) as HTMLInputElement

        if (password !== confirmation) {
            setFieldErrors({password_confirmation: 'Passwords do not match.'})
            confirmationInput.focus()
            return
        }

        setSubmitting(true)

        try {
            await register(username,email,password,confirmation)
            onNavigate('home')
        } catch (err) {
            if (err instanceof ApiError) {
                if (err.status === 429) {
                    setFormError('Too many registration attempts. Please wait a minute and try again.')
                } else {
                    const nextFieldErrors = extractFieldErrors(err.errors)
                    if (Object.keys(nextFieldErrors).length > 0) {
                        setFieldErrors(nextFieldErrors)
                    } else {
                        setFormError(err.message)
                    }
                }
            } else {
                setFormError('Unable to create account. Please try again.')
            }
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div className="login-page">

            {/*Header*/}
            <header className="login-header">
                <div className="brand">
                    <div className="brand-icon" aria-hidden="true">S</div>
                    <span>SPOF</span>
                </div>
            </header>

            {/*Registration Form*/}
            <main className="login-main">
                <section className="login-card">

                    <div className="status-indicators" aria-hidden="true">
                        <span className="indicator red" />
                        <span className="indicator yellow" />
                        <span className="indicator green" />
                    </div>

                    <div className="login-heading">
                        <h1>Create an account</h1>
                        <p>Join SPOF and start practising system design.</p>
                    </div>

                    {formError && (
                        <p className="form-error" role="alert">
                            {formError}
                        </p>
                    )}

                    <form onSubmit={handleSubmit}>

                        {/*Username*/}
                        <div className="form-group">
                            <label htmlFor="username">Username</label>
                            <input
                                type="text"
                                id="username"
                                name="username"
                                placeholder="Choose a username"
                                autoComplete="username"
                                autoCapitalize="none"
                                spellCheck={false}
                                minLength={3}
                                maxLength={30}
                                className={fieldErrors.username ? 'input-error' : undefined}
                                aria-invalid={Boolean(fieldErrors.username)}
                                aria-describedby={fieldErrors.username ? 'username-error' : undefined}
                                onChange={() => clearFieldError('username')}
                                required
                            />
                            {fieldErrors.username && (
                                <span id="username-error" className="field-error" role="alert">
                                    {fieldErrors.username}
                                </span>
                            )}
                        </div>

                        {/*Email*/}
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

                        {/*Password*/}
                        <div className="form-group">
                            <label htmlFor="password">Password</label>

                            <div className="password-input">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    id="password"
                                    name="password"
                                    placeholder="Create a password"
                                    autoComplete="new-password"
                                    minLength={8}
                                    maxLength={128}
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

                        {/*Password Confirmation*/}
                        <div className="form-group">
                            <label htmlFor="confirm-password">
                                Confirm password
                            </label>

                            <div className="password-input">
                                <input
                                    type={showConfirmation ? 'text' : 'password'}
                                    id="confirm-password"
                                    name="password_confirmation"
                                    placeholder="Re-enter your password"
                                    autoComplete="new-password"
                                    minLength={8}
                                    maxLength={128}
                                    className={fieldErrors.password_confirmation ? 'input-error' : undefined}
                                    aria-invalid={Boolean(fieldErrors.password_confirmation)}
                                    aria-describedby={
                                        fieldErrors.password_confirmation ? 'confirm-password-error' : undefined
                                    }
                                    onChange={() => clearFieldError('password_confirmation')}
                                    required
                                />

                                <button
                                    type="button"
                                    onClick={() =>
                                        setShowConfirmation(current => !current)
                                    }
                                    aria-label={
                                        showConfirmation
                                            ? 'Hide password confirmation'
                                            : 'Show password confirmation'
                                    }
                                    aria-controls="confirm-password"
                                    aria-pressed={showConfirmation}
                                >
                                    {showConfirmation ? 'Hide' : 'Show'}
                                </button>
                            </div>
                            {fieldErrors.password_confirmation && (
                                <span id="confirm-password-error" className="field-error" role="alert">
                                    {fieldErrors.password_confirmation}
                                </span>
                            )}
                        </div>

                        {/*Terms and Conditions*/}
                        <div className="remember-me">
                            <label>
                                <input
                                    type="checkbox"
                                    name="terms"
                                    value="accepted"
                                    required
                                />
                                <span>
                                    I agree to the{' '}
                                    <a href="/terms" className="terms-link">
                                        Terms and Conditions
                                    </a>
                                </span>
                            </label>
                        </div>

                        {/*Submit*/}
                        <button
                            type="submit"
                            className="signin-button"
                            disabled={submitting}
                        >
                            <span>
                                {submitting ? 'Creating account...' : 'Create account'}
                            </span>
                            <span aria-hidden="true">→</span>
                        </button>

                    </form>

                    {/*Login Redirect*/}
                    <div className="register-prompt">
                        Already have an account?
                        <a
                            href="/login"
                            onClick={e => {
                                e.preventDefault()
                                onNavigate('login')
                            }}
                        >
                            {' '}Sign in
                        </a>
                    </div>

                </section>
            </main>

        </div>
    )
}

export default Register
