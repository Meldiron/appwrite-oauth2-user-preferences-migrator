import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { getAccessToken } from '../lib/session'
import { getAuthorizedProjectIds } from '../lib/oidc'
import { getProject } from '../lib/adminApi'

const KEY = 'aw_selected_project'
const ProjectContext = createContext(null)

function load() {
  try {
    return JSON.parse(sessionStorage.getItem(KEY)) || null
  } catch {
    return null
  }
}

export function clearStoredProject() {
  sessionStorage.removeItem(KEY)
}

// Holds the project the dashboard operates on, plus the set of projects the
// signed-in user is authorized to manage. That set isn't fetched from an admin
// API anymore — it's decoded from the access token's `authorization_details`.
export function ProjectProvider({ children }) {
  const [project, setProject] = useState(load)
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const refreshProjects = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const token = await getAccessToken()
      const ids = await getAuthorizedProjectIds(token)
      // With no concrete project ids authorized (e.g. only a '*' wildcard grant,
      // which we ignore), there's nothing to operate on. Ask the user to
      // re-authorize with specific projects.
      if (ids.length === 0) {
        throw new Error(
          'No specific project is authorized for this session. Sign out and sign in again, choosing one or more projects to manage.',
        )
      }
      // Resolve each authorized id to its full project in parallel. A single
      // failed lookup falls back to showing just the id rather than dropping
      // the whole list.
      const list = await Promise.all(
        ids.map((id) =>
          getProject(id)
            .then((p) => ({ id: p.$id, name: p.name }))
            .catch(() => ({ id, name: id })),
        ),
      )
      setProjects(list)
      return list
    } catch (e) {
      setError(e?.message || 'Failed to load authorized projects.')
      setProjects([])
      return []
    } finally {
      setLoading(false)
    }
  }, [])

  const selectProject = useCallback((p) => {
    setProject(p)
    sessionStorage.setItem(KEY, JSON.stringify(p))
  }, [])

  const clearProject = useCallback(() => {
    setProject(null)
    clearStoredProject()
  }, [])

  const value = useMemo(
    () => ({
      project,
      projects,
      loading,
      error,
      refreshProjects,
      selectProject,
      clearProject,
    }),
    [project, projects, loading, error, refreshProjects, selectProject, clearProject],
  )

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>
}

export function useProject() {
  const ctx = useContext(ProjectContext)
  if (!ctx) throw new Error('useProject must be used within a ProjectProvider')
  return ctx
}
