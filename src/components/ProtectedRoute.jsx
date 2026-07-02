import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

// Guards routes so only signed-in users reach them. While the initial session
// check is in flight we render a lightweight loading state to avoid flashing
// the login page for an already-authenticated user.
export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="centered">
        <div className="spinner" />
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return children
}
