import { useEffect, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { account, config, resolveProvider } from '../lib/appwrite'
import { useAuth } from '../context/AuthContext'
import Logo from '../components/Logo'

export default function Login() {
  const { user, loading } = useAuth()
  const [params] = useSearchParams()
  const [error, setError] = useState(params.get('error') ? 'OAuth sign-in failed. Please try again.' : '')

  useEffect(() => {
    document.title = 'Sign in · Preferences migrator'
  }, [])

  if (!loading && user) {
    return <Navigate to="/dashboard" replace />
  }

  const signIn = () => {
    setError('')
    const origin = window.location.origin
    const success = `${origin}/oauth/callback`
    const failure = `${origin}/login?error=oauth`

    // OAuth2 *token* flow: Appwrite redirects to the provider, then redirects
    // back to `success` with `userId` and `secret` query params. We exchange
    // those for a session ourselves via account.createSession() on the callback.
    account.createOAuth2Token({
      provider: resolveProvider(config.oauthProvider),
      success,
      failure,
      scopes: config.oauthScopes,
    })
  }

  return (
    <div className="centered">
      <div className="card login-card">
        <div className="brand">
          <Logo size={40} />
          <h1 className="gradient-text">Preferences migrator</h1>
        </div>
        <p className="muted">
        Manage user preferences of your Appwrite project.
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <button className="btn btn-primary btn-block" onClick={signIn}>
          <AppwriteMark small /> Sign in with Appwrite
        </button>
      </div>
    </div>
  )
}

// Official Appwrite logomark (https://appwrite.io/assets — logomark/logo.svg).
// `light` renders it white (for use on the pink primary button).
function AppwriteMark() {
  const width = 16;
  const height = Math.round((width * 98) / 112) // preserve the 112×98 aspect ratio
  const fill = '#FFFFFF';
  
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 112 98"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M111.1 73.4729V97.9638H48.8706C30.7406 97.9638 14.9105 88.114 6.44112 73.4729C5.2099 71.3444 4.13229 69.1113 3.22835 66.7935C1.45387 62.2516 0.338421 57.3779 0 52.2926V45.6712C0.0734729 44.5379 0.189248 43.4135 0.340647 42.3025C0.650124 40.0227 1.11768 37.7918 1.73218 35.6232C7.54544 15.0641 26.448 0 48.8706 0C71.2932 0 90.1935 15.0641 96.0068 35.6232H69.3985C65.0302 28.9216 57.4692 24.491 48.8706 24.491C40.272 24.491 32.711 28.9216 28.3427 35.6232C27.0113 37.6604 25.9782 39.9069 25.3014 42.3025C24.7002 44.4266 24.3796 46.6664 24.3796 48.9819C24.3796 56.0019 27.3319 62.3295 32.0653 66.7935C36.4515 70.9369 42.3649 73.4729 48.8706 73.4729H111.1Z"
        fill={fill}
      />
      <path
        d="M111.1 42.3027V66.7937H65.6759C70.4094 62.3297 73.3616 56.0021 73.3616 48.9821C73.3616 46.6666 73.041 44.4268 72.4399 42.3027H111.1Z"
        fill={fill}
      />
    </svg>
  )
}
