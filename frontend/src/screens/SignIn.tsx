import { useState, type FormEvent } from 'react'
import { friendlyAuthError, useAuth } from '../auth'

type Mode = 'signin' | 'signup' | 'confirm'

export function SignIn() {
  const auth = useAuth()
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      if (mode === 'signin') {
        const result = await auth.signIn(email.trim(), password)
        if (result === 'confirm') {
          await auth.resend(email.trim())
          setMode('confirm')
          setInfo(`Your account needs its email code. We sent a new one to ${email.trim()}.`)
        }
      } else if (mode === 'signup') {
        await auth.signUp(email.trim(), password)
        setMode('confirm')
        setInfo(`We emailed a 6-digit code to ${email.trim()}.`)
      } else {
        await auth.confirm(email.trim(), code)
        await auth.signIn(email.trim(), password)
      }
    } catch (err) {
      setError(friendlyAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  async function resend() {
    setError(null)
    try {
      await auth.resend(email.trim())
      setInfo(`We sent a new code to ${email.trim()}.`)
    } catch (err) {
      setError(friendlyAuthError(err))
    }
  }

  return (
    <div className="signin">
      <section className="signin-intro">
        <h1 className="h1">
          Bring the cover
        </h1>
        <p className="lead">Sign in to claim a stray and get the exact spot.</p>
        <p className="muted">
          Reporting needs no account. Claiming does, so each animal has one person who said they will come.
        </p>
      </section>

      <section className="card signin-card" aria-labelledby="signin-title">
        {mode !== 'confirm' && (
          <div className="tabs" role="tablist" aria-label="Account">
            <button type="button" role="tab" aria-selected={mode === 'signin'} onClick={() => { setMode('signin'); setError(null) }}>
              Sign in
            </button>
            <button type="button" role="tab" aria-selected={mode === 'signup'} onClick={() => { setMode('signup'); setError(null) }}>
              Create account
            </button>
          </div>
        )}
        <h2 id="signin-title" className="h2">
          {mode === 'signin' ? 'Welcome back' : mode === 'signup' ? 'Create your account' : 'Enter your code'}
        </h2>

        <form onSubmit={submit} className="form" noValidate={false}>
          {mode !== 'confirm' ? (
            <>
              <label className="field">
                <span>Email</span>
                <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              <label className="field">
                <span>Password</span>
                <input
                  type="password"
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                {mode === 'signup' && <small>At least 8 characters, with a lowercase letter and a number.</small>}
              </label>
            </>
          ) : (
            <label className="field">
              <span>6-digit code</span>
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
          )}

          {info && <p className="note" role="status">{info}</p>}
          {error && <p className="error" role="alert">{error}</p>}

          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'One moment…' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Confirm and sign in'}
          </button>
          {mode === 'confirm' && (
            <button type="button" className="link-btn" onClick={resend}>
              Send a new code
            </button>
          )}
        </form>
      </section>
    </div>
  )
}
