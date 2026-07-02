import { useEffect } from 'react'
import { useProject } from '../context/ProjectContext'
import { useAuth } from '../context/AuthContext'

// Single-step modal listing the projects the signed-in user is authorized to
// manage (decoded from the access token's `authorization_details`). Selecting
// one sets it as the dashboard's active project.
export default function ProjectPicker({ onClose, dismissable = true }) {
  const { projects, loading, error, refreshProjects, selectProject } = useProject()
  const { logout } = useAuth()

  useEffect(() => {
    refreshProjects()
  }, [refreshProjects])

  const pick = (p) => {
    selectProject(p)
    onClose()
  }

  return (
    <div className="modal-overlay" onClick={() => dismissable && onClose()}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Select project</h2>
          {dismissable && (
            <button className="icon-btn" onClick={onClose} aria-label="Close">
              ✕
            </button>
          )}
        </div>

        <div className="modal-body">
          {error && <div className="alert alert-error">{error}</div>}

          {loading ? (
            <div className="loading-row" style={{ padding: '24px 0' }}>
              <div className="spinner" />
              <span>Loading…</span>
            </div>
          ) : (
            <ul className="pick-list">
              {projects.length === 0 && (
                <li className="muted pick-empty">No authorized projects found.</li>
              )}
              {projects.map((p) => (
                <li key={p.id}>
                  <button className="pick-item" onClick={() => pick(p)}>
                    <span className="pick-name">{p.name}</span>
                    <span className="muted xsmall">{p.id}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="modal-foot picker-foot">
          <div className="modal-foot-left">
            <button className="btn btn-ghost" onClick={logout}>
              Sign out
            </button>
          </div>
          {dismissable && (
            <button className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
