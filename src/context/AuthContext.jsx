import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { account } from '../lib/appwrite'
import { clearAccessToken } from '../lib/session'
import { clearStoredProject } from './ProjectContext'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  // Re-check the current session against Appwrite. Returns the user or null.
  const refresh = useCallback(async () => {
    try {
      const me = await account.get()
      setUser(me)
      return me
    } catch {
      setUser(null)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const logout = useCallback(async () => {
    try {
      await account.deleteSession('current')
    } catch {
      // ignore — session may already be gone
    }
    clearAccessToken()
    clearStoredProject()
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, refresh, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
