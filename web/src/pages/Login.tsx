import { useState } from 'react'
import type { FormEvent } from 'react'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'

const DEMO_ACCOUNTS = [
  { label: 'Student', phone: '08123456789', password: 'student123' },
  { label: 'Admin', phone: '08000000000', password: 'admin123' },
  { label: 'Artisan', phone: '07012345678', password: 'artisan123' },
]

export default function Login() {
  const { signIn } = useAuth()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setPending(true)

    try {
      await signIn({ phone: phone.trim(), password })
    } catch (caught) {
      const message = caught instanceof ApiError ? caught.message : 'Something went wrong. Try again.'
      setError(message)
    } finally {
      setPending(false)
    }
  }

  const useDemo = (demo: (typeof DEMO_ACCOUNTS)[number]) => {
    setPhone(demo.phone)
    setPassword(demo.password)
    setError(null)
  }

  return (
    <div className="screen screen--auth">
      <div className="brand">
        <span className="brand__mark" aria-hidden="true" />
        <span className="brand__name">CampusPadi</span>
      </div>

      <h1 className="auth__title">Welcome back</h1>
      <p className="auth__subtitle">Sign in with the phone number you registered on campus.</p>

      <form className="card form" onSubmit={submit}>
        <label className="field">
          <span className="field__label">Phone number</span>
          <input
            className="input"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="08123456789"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            required
          />
        </label>

        <label className="field">
          <span className="field__label">Password</span>
          <input
            className="input"
            type="password"
            autoComplete="current-password"
            placeholder="Your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </label>

        {error ? <p className="alert">{error}</p> : null}

        <button className="button" type="submit" disabled={pending}>
          {pending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <div className="demo">
        <p className="demo__label">Demo accounts</p>
        <div className="demo__row">
          {DEMO_ACCOUNTS.map((demo) => (
            <button key={demo.phone} className="chip" type="button" onClick={() => useDemo(demo)}>
              {demo.label}
            </button>
          ))}
        </div>
      </div>

      <p className="footnote">
        {api.mode === 'mock'
          ? 'Running on local demo data — no API calls are made yet.'
          : 'Connected to the CampusPadi API.'}
      </p>
    </div>
  )
}
