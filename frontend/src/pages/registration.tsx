import { useState, type FormEvent } from 'react'
import '../styles/registration.css'

function Register() {
    const [showPassword,setShowPassword] = useState(false)
    const [showConfirmation,setShowConfirmation] = useState(false)

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()

        const form = event.currentTarget
        const formData = new FormData(form)

        const password = formData.get('password')
        const confirmation = formData.get('password_confirmation')

        const confirmationInput = form.elements.namedItem(
            'password_confirmation'
        ) as HTMLInputElement

        //Validate password confirmation
        if (password !== confirmation) {
            confirmationInput.setCustomValidity('Passwords do not match.')
            confirmationInput.reportValidity()
            return
        }

        confirmationInput.setCustomValidity('')

        //Laravel backend Support to be aded here!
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
                                minLength={3}
                                maxLength={30}
                                required
                            />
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
                                required
                            />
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
                                    onChange={event =>
                                        event.currentTarget.setCustomValidity('')
                                    }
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
                        <button type="submit" className="signin-button">
                            <span>Create account</span>
                            <span aria-hidden="true">→</span>
                        </button>

                    </form>

                    {/*Login Redirect*/}
                    <div className="register-prompt">
                        Already have an account?
                        <a href="/login"> Sign in</a>
                    </div>

                </section>
            </main>

        </div>
    )
}

export default Register
