import { useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { login, register } from '../../api/auth'
import { ApiError } from '../../api/client'
import logoUrl from '../../assets/eneba-logo.svg'
import { signIn, useUser } from '../../auth/authStore'
import Button from '../../components/ui/Button'
import TextField from '../../components/ui/TextField'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import styles from './AuthPage.module.scss'

// The API enforces the same minimum.
const MIN_PASSWORD_LENGTH = 8

const modes = {
  login: {
    title: 'Log in',
    question: 'New here?',
    otherPath: '/register',
    otherLabel: 'Create an account',
    submit: 'Log in',
    submitting: 'Logging in…',
    send: login,
  },
  register: {
    title: 'Create an account',
    question: 'Already have an account?',
    otherPath: '/login',
    otherLabel: 'Log in',
    submit: 'Create account',
    submitting: 'Creating account…',
    send: register,
  },
}

type AuthMode = keyof typeof modes
type FormErrors = { email?: string; password?: string; form?: string }

// Links to this page pass where the visitor was as router state, so signing in
// returns them there. It is not a URL parameter, so a crafted link can't send
// anyone to another site.
type AuthState = { from?: string } | null

function AuthPage({ mode }: { mode: AuthMode }) {
  const text = modes[mode]
  useDocumentTitle(text.title)
  const user = useUser()
  const state = useLocation().state as AuthState

  // Covers both a finished form and a signed-in visitor opening this page.
  if (user) return <Navigate to={state?.from ?? '/'} replace />

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link to="/">
          <img src={logoUrl} alt="Eneba home" />
        </Link>
      </header>

      <main className={styles.main}>
        <p className={styles.welcome}>
          Hello!{' '}
          <br />
          Nice to see you!
        </p>

        <section className={styles.card} aria-labelledby="auth-title">
          <h1 className={styles.title} id="auth-title">
            {text.title}
          </h1>
          <p className={styles.switch}>
            {text.question}{' '}
            <Link to={text.otherPath} state={state} replace>
              {text.otherLabel}
            </Link>
          </p>
          <AuthForm key={mode} mode={mode} />
          <p className={styles.notice}>
            This is a student demo, not the real Eneba. Don't use a password you use elsewhere.
          </p>
        </section>
      </main>
    </div>
  )
}

function AuthForm({ mode }: { mode: AuthMode }) {
  const text = modes[mode]
  const formRef = useRef<HTMLFormElement>(null)
  const [errors, setErrors] = useState<FormErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [passwordVisible, setPasswordVisible] = useState(false)

  function fail(next: FormErrors) {
    setErrors(next)
    const field = next.email ? 'email' : 'password'
    formRef.current?.querySelector<HTMLInputElement>(`[name=${field}]`)?.focus()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return

    const data = new FormData(event.currentTarget)
    const email = String(data.get('email')).trim()
    const password = String(data.get('password'))
    const invalid = validate(mode, email, password)
    if (invalid) return fail(invalid)

    setErrors({})
    setSubmitting(true)
    try {
      signIn(await text.send({ email, password }))
    } catch (error) {
      setSubmitting(false)
      fail(toFormErrors(error))
    }
  }

  return (
    <form ref={formRef} className={styles.form} onSubmit={submit} noValidate>
      <TextField label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
      <TextField
        label="Password"
        name="password"
        type={passwordVisible ? 'text' : 'password'}
        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
        hint={mode === 'register' ? `At least ${MIN_PASSWORD_LENGTH} characters.` : undefined}
        error={errors.password}
        action={
          <button
            type="button"
            className={styles.reveal}
            aria-label={passwordVisible ? 'Hide password' : 'Show password'}
            onClick={() => setPasswordVisible((visible) => !visible)}
          >
            {passwordVisible ? 'Hide' : 'Show'}
          </button>
        }
      />
      {errors.form && (
        <p className={styles.formError} role="alert">
          {errors.form}
        </p>
      )}
      <Button type="submit" aria-disabled={submitting}>
        {submitting ? text.submitting : text.submit}
      </Button>
    </form>
  )
}

// Catches the obvious mistakes without a round trip. The API has the final say.
function validate(mode: AuthMode, email: string, password: string): FormErrors | null {
  const errors: FormErrors = {}
  if (!/^\S+@\S+\.\S+$/.test(email)) errors.email = 'Enter a valid email address, like name@example.com.'
  if (!password) errors.password = 'Enter your password.'
  else if (mode === 'register' && password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`
  }
  return errors.email || errors.password ? errors : null
}

function toFormErrors(error: unknown): FormErrors {
  if (!(error instanceof ApiError) || !error.reason) {
    return { form: "Couldn't reach the server. Check your connection and try again." }
  }
  if (error.field === 'email' || error.field === 'password') return { [error.field]: error.reason }
  return { form: error.reason }
}

export default AuthPage
