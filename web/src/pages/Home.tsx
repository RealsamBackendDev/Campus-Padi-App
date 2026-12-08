import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import type { School } from '../lib/api'
import { useAuth } from '../lib/auth'

const MODULES = [
  { icon: '🛠️', label: 'Artisans' },
  { icon: '🔍', label: 'Lost & Found' },
  { icon: '🛍️', label: 'Marketplace' },
  { icon: '🍲', label: 'Food' },
  { icon: '🖨️', label: 'Printing' },
  { icon: '📚', label: 'Study' },
  { icon: '💬', label: 'Messages' },
  { icon: '🏠', label: 'Housing' },
]

export default function Home() {
  const { session, signOut } = useAuth()
  const [schools, setSchools] = useState<School[]>([])
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    let active = true

    api
      .schools()
      .then((list) => {
        if (!active) return
        setSchools(list)
        setLoadState('ready')
      })
      .catch(() => {
        if (!active) return
        setLoadState('error')
      })

    return () => {
      active = false
    }
  }, [])

  if (!session) return null

  const firstName = session.user.name.split(' ')[0]
  const initial = session.user.name.charAt(0).toUpperCase()

  return (
    <div className="screen">
      <header className="topbar">
        <div>
          <p className="topbar__greeting">Hi {firstName}</p>
          <p className="topbar__meta">{session.user.department ?? 'Student'}</p>
        </div>
        <div className="topbar__actions">
          <button className="avatar" type="button" onClick={signOut} title="Sign out">
            {initial}
          </button>
        </div>
      </header>

      <section className="card campus">
        <p className="campus__label">Your campus</p>
        <p className="campus__name">{session.user.school?.name ?? 'Campus not set'}</p>
        <div className="campus__row">
          <span className="badge">{session.user.role.replace('_', ' ').toLowerCase()}</span>
          {session.user.studentId ? <span className="badge badge--ghost">{session.user.studentId}</span> : null}
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">Schools on CampusPadi</h2>
          <span className={`pill pill--${api.mode}`}>{api.mode === 'mock' ? 'demo data' : 'live'}</span>
        </div>

        {loadState === 'loading' ? <p className="muted">Loading schools…</p> : null}
        {loadState === 'error' ? <p className="alert">Could not load schools from the API.</p> : null}

        <ul className="school-list">
          {schools.map((school) => (
            <li key={school.id} className="school">
              <span className="school__badge">{school.shortName.slice(0, 3)}</span>
              <span className="school__body">
                <span className="school__name">{school.name}</span>
                <span className="school__meta">
                  {school.city}, {school.state}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">Modules</h2>
          <span className="pill pill--soon">in progress</span>
        </div>
        <div className="module-grid">
          {MODULES.map((module) => (
            <div key={module.label} className="module">
              <span className="module__icon" aria-hidden="true">
                {module.icon}
              </span>
              <span className="module__label">{module.label}</span>
            </div>
          ))}
        </div>
      </section>

      <button className="button button--ghost" type="button" onClick={signOut}>
        Sign out
      </button>
    </div>
  )
}
