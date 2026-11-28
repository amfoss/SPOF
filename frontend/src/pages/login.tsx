import {useState,type FormEvent} from 'react'
import '../styles/login.css'

function Login() {
    const [showPassword,setShowPassword] = useState(false)
    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        //Gotta link this to the laravel backend once its up!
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
                                required
                            />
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

                        <div className="remember-me">
                            <label>
                                <input
                                    type="checkbox"
                                    name="rememberMe"
                                />
                                <span>Remember me</span>
                            </label>
                        </div>

                        <button type="submit" className="signin-button">
                            <span>Sign in</span>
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
                        <a href="/register"> Sign up</a>
                    </div>

                </section>
            </main>
        </div>
    )
}

export default Login
