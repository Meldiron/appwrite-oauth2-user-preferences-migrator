import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useProject } from '../context/ProjectContext'
import { listUsers, listAllUsers } from '../lib/adminApi'
import MigrationModal from '../components/MigrationModal'
import ProjectPicker from '../components/ProjectPicker'
import Logo from '../components/Logo'

const PAGE_SIZE = 25

export default function Dashboard() {
  const { user, logout } = useAuth()
  const { project, refreshProjects, selectProject } = useProject()
  const projectId = project?.id || null

  const [users, setUsers] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Selection persists across pages: a map of userId -> user object.
  const [selected, setSelected] = useState(() => new Map())
  const [selectingAll, setSelectingAll] = useState(false)

  const [modalOpen, setModalOpen] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  // True while we're resolving the authorized projects to decide whether to
  // auto-select the only one or open the picker.
  const [resolvingProject, setResolvingProject] = useState(!project)

  useEffect(() => {
    document.title = 'Dashboard · Preferences migrator'
  }, [])

  // When no project is chosen yet, resolve the authorized projects: if there's
  // exactly one, select it automatically and skip the picker. Otherwise open
  // the picker so the user can choose (or see an error / sign out when none are
  // authorized).
  useEffect(() => {
    if (project) return
    let cancelled = false
    setResolvingProject(true)
    ;(async () => {
      const list = await refreshProjects()
      if (cancelled) return
      if (list.length === 1) {
        selectProject(list[0])
      } else {
        setPickerOpen(true)
      }
      setResolvingProject(false)
    })()
    return () => {
      cancelled = true
    }
  }, [project, refreshProjects, selectProject])

  // Reset paging/selection whenever the active project changes.
  useEffect(() => {
    setPage(0)
    setSearch('')
    setSearchInput('')
    setSelected(new Map())
  }, [projectId])

  const load = useCallback(async () => {
    if (!projectId) return
    setLoading(true)
    setError('')
    try {
      const res = await listUsers(projectId, {
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
        search,
      })
      setUsers(res.users)
      setTotal(res.total)
    } catch (e) {
      setError(e?.message || 'Failed to load users.')
      setUsers([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }, [projectId, page, search])

  useEffect(() => {
    load()
  }, [load])

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const allOnPageSelected = users.length > 0 && users.every((u) => selected.has(u.$id))

  const toggleOne = (u) => {
    setSelected((prev) => {
      const next = new Map(prev)
      if (next.has(u.$id)) next.delete(u.$id)
      else next.set(u.$id, u)
      return next
    })
  }

  const togglePage = () => {
    setSelected((prev) => {
      const next = new Map(prev)
      if (allOnPageSelected) {
        users.forEach((u) => next.delete(u.$id))
      } else {
        users.forEach((u) => next.set(u.$id, u))
      }
      return next
    })
  }

  const selectAllMatching = async () => {
    setSelectingAll(true)
    setError('')
    try {
      const all = await listAllUsers(projectId, { search })
      setSelected(new Map(all.map((u) => [u.$id, u])))
    } catch (e) {
      setError(e?.message || 'Failed to select all users.')
    } finally {
      setSelectingAll(false)
    }
  }

  const clearSelection = () => setSelected(new Map())

  const submitSearch = (e) => {
    e.preventDefault()
    setPage(0)
    setSearch(searchInput.trim())
  }

  const selectedUsers = useMemo(() => Array.from(selected.values()), [selected])

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand small">
          <Logo size={22} /> Preferences migrator
          {project && (
            <button className="project-pill" onClick={() => setPickerOpen(true)}>
              <span className="project-pill-name">{project.name}</span>
              <span className="muted xsmall">Change ▾</span>
            </button>
          )}
        </div>
        <div className="topbar-right">
          <span className="muted small">{user?.email || user?.name}</span>
          <button className="btn btn-ghost" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      <main className="container">
        {resolvingProject ? (
          <div className="loading-row" style={{ padding: '48px 0', justifyContent: 'center' }}>
            <div className="spinner" /> <span>Loading projects…</span>
          </div>
        ) : !project ? (
          <div className="empty-state">
            <h1>No project selected</h1>
            <p className="muted">
              Choose one of your authorized projects to manage its users.
            </p>
            <button className="btn btn-primary" onClick={() => setPickerOpen(true)}>
              Select a project
            </button>
          </div>
        ) : (
          <>
            <div className="page-head">
              <div>
                <h1>Users</h1>
                <p className="muted">{total} total in {project.name}</p>
              </div>
              <div className="page-actions">
                <button
                  className="btn btn-primary"
                  disabled={selected.size === 0}
                  onClick={() => setModalOpen(true)}
                >
                  Apply preferences migration
                  {selected.size > 0 ? ` (${selected.size})` : ''}
                </button>
              </div>
            </div>

            {error && <div className="alert alert-error">{error}</div>}

            <div className="toolbar">
              <form onSubmit={submitSearch} className="search">
                <input
                  type="text"
                  placeholder="Search by name, email, phone…"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
                <button className="btn" type="submit">
                  Search
                </button>
              </form>
              <div className="selection-info">
                {selected.size > 0 ? (
                  <>
                    <span className="muted small">{selected.size} selected</span>
                    <button className="btn btn-ghost small" onClick={clearSelection}>
                      Clear
                    </button>
                  </>
                ) : null}
                <button
                  className="btn btn-ghost small"
                  onClick={selectAllMatching}
                  disabled={selectingAll || total === 0}
                >
                  {selectingAll ? 'Selecting…' : `Select all ${total}`}
                </button>
              </div>
            </div>

            <div className="table-wrap">
              <table className="users-table">
                <thead>
                  <tr>
                    <th className="checkbox-col">
                      <input
                        type="checkbox"
                        checked={allOnPageSelected}
                        onChange={togglePage}
                        aria-label="Select all on page"
                      />
                    </th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Status</th>
                    <th>Pref keys</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="table-empty">
                        <div className="loading-row">
                          <div className="spinner" /> <span>Loading users…</span>
                        </div>
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="table-empty muted">
                        No users found.
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => {
                      const prefKeys = Object.keys(u.prefs || {})
                      return (
                        <tr
                          key={u.$id}
                          className={selected.has(u.$id) ? 'row-selected' : ''}
                          onClick={() => toggleOne(u)}
                        >
                          <td className="checkbox-col" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={selected.has(u.$id)}
                              onChange={() => toggleOne(u)}
                              aria-label={`Select ${u.name || u.$id}`}
                            />
                          </td>
                          <td>
                            <div className="user-name">{u.name || <span className="muted">—</span>}</div>
                            <div className="muted xsmall">{u.$id}</div>
                          </td>
                          <td>{u.email || <span className="muted">—</span>}</td>
                          <td>
                            <span className={`badge ${u.status ? 'badge-ok' : 'badge-off'}`}>
                              {u.status ? 'Active' : 'Blocked'}
                            </span>
                          </td>
                          <td>
                            {prefKeys.length === 0 ? (
                              <span className="muted">none</span>
                            ) : (
                              <div className="chips">
                                {prefKeys.slice(0, 4).map((k) => (
                                  <span className="chip" key={k}>
                                    {k}
                                  </span>
                                ))}
                                {prefKeys.length > 4 && (
                                  <span className="chip chip-more">+{prefKeys.length - 4}</span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="muted small">
                            {u.$createdAt ? new Date(u.$createdAt).toLocaleDateString() : '—'}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="pagination">
              <button
                className="btn btn-ghost"
                disabled={page === 0 || loading}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                ‹ Prev
              </button>
              <span className="muted small">
                Page {page + 1} of {pageCount}
              </span>
              <button
                className="btn btn-ghost"
                disabled={page + 1 >= pageCount || loading}
                onClick={() => setPage((p) => p + 1)}
              >
                Next ›
              </button>
            </div>
          </>
        )}
      </main>

      {modalOpen && (
        <MigrationModal
          projectId={projectId}
          users={selectedUsers}
          onClose={() => setModalOpen(false)}
          onDone={() => {
            setModalOpen(false)
            clearSelection()
            load()
          }}
        />
      )}

      {pickerOpen && (
        <ProjectPicker
          dismissable={Boolean(project)}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  )
}
