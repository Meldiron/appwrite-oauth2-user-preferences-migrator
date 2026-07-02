import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { account } from '../lib/appwrite'
import { setAccessToken } from '../lib/session'
import { useAuth } from '../context/AuthContext'

// Landing route for account.createOAuth2Token()'s success redirect. Appwrite
// redirects here with `userId` and `secret` query params; we exchange them for
// a session via account.createSession(), then confirm it and enter the
// dashboard.
export default function OAuthCallback() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { refresh } = useAuth()
  const [error, setError] = useState('')
  const ran = useRef(false)

  useEffect(() => {
    // StrictMode double-invokes effects in dev; guard against running twice.
    if (ran.current) return
    ran.current = true

    ;(async () => {
      try {
        const userId = params.get('userId')
        const secret = params.get('secret')
        if (!userId || !secret) {
          throw new Error('Missing OAuth credentials in redirect.')
        }

        // Exchange the token flow's userId/secret for an active session.
        await account.createSession({ userId, secret })

        // Seed the bearer access token for admin (node-appwrite) calls with the
        // session's provider access token. If it isn't present here, session.js
        // reads it via account.getSession('current') on first use.
        const session = await account.getSession('current')
        if (session?.providerAccessToken) setAccessToken(session.providerAccessToken)
        await refresh()
        navigate('/dashboard', { replace: true })
      } catch (e) {
        setError(e?.message || 'Failed to complete sign-in.')
      }
    })()
  }, [navigate, refresh, params])

  return (
    <div className="centered">
      <div className="card">
        {error ? (
          <>
            <div className="alert alert-error">{error}</div>
            <button className="btn" onClick={() => navigate('/login', { replace: true })}>
              Back to sign in
            </button>
          </>
        ) : (
          <div className="loading-row">
            <div className="spinner" />
            <span>Completing sign-in…</span>
          </div>
        )}
      </div>
    </div>
  )
}
