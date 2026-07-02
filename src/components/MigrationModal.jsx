import { useEffect, useMemo, useState } from 'react'
import { getUserPrefs, updateUserPrefs } from '../lib/adminApi'

const CONCURRENCY = 5

// Run async `worker` over `items` with a bounded number of parallel tasks,
// invoking onProgress() after each completion.
async function runPool(items, worker, onProgress) {
  const results = new Array(items.length)
  let cursor = 0
  async function next() {
    while (cursor < items.length) {
      const i = cursor++
      results[i] = await worker(items[i], i)
      onProgress()
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, next))
  return results
}

export default function MigrationModal({ projectId, users, onClose, onDone }) {
  const [mode, setMode] = useState('add') // add | delete
  const [key, setKey] = useState('')
  const [value, setValue] = useState('')
  const [phase, setPhase] = useState('config') // config | running | done
  const [done, setDone] = useState(0)
  const [results, setResults] = useState([])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && phase !== 'running') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, phase])

  const trimmedKey = key.trim()
  const canApply = trimmedKey.length > 0

  const summary = useMemo(() => {
    const ok = results.filter((r) => r.status === 'ok').length
    const skip = results.filter((r) => r.status === 'skip').length
    const err = results.filter((r) => r.status === 'error').length
    return { ok, skip, err }
  }, [results])

  const apply = async () => {
    if (!canApply) return
    setPhase('running')
    setDone(0)

    const k = trimmedKey
    const out = await runPool(
      users,
      async (u) => {
        const base = { id: u.$id, name: u.name || u.email || u.$id }
        try {
          // Fetch the latest prefs (the list view's copy may be stale), apply the
          // single-key change, and write back the full object.
          const current = await getUserPrefs(projectId, u.$id)

          if (mode === 'delete') {
            if (!(k in current)) {
              return { ...base, status: 'skip', detail: 'key not present' }
            }
            const nextPrefs = { ...current }
            delete nextPrefs[k]
            await updateUserPrefs(projectId, u.$id, nextPrefs)
            return { ...base, status: 'ok', detail: `removed ${k}` }
          }

          // add mode
          if (k in current && current[k] === value) {
            return { ...base, status: 'skip', detail: 'already set' }
          }
          await updateUserPrefs(projectId, u.$id, { ...current, [k]: value })
          return { ...base, status: 'ok', detail: `set ${k} = ${JSON.stringify(value)}` }
        } catch (e) {
          return { ...base, status: 'error', error: e?.message || 'Update failed' }
        }
      },
      () => setDone((d) => d + 1),
    )

    setResults(out)
    setPhase('done')
  }

  const userCount = users.length
  const plural = userCount === 1 ? '' : 's'

  return (
    <div className="modal-overlay" onClick={() => phase !== 'running' && onClose()}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Apply preferences migration</h2>
          <button
            className="icon-btn"
            onClick={onClose}
            disabled={phase === 'running'}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {phase === 'config' && (
          <div className="modal-body">
            <p className="muted">
              Choose an action to apply to <strong>{userCount}</strong> selected
              user{plural}.
            </p>

            <label className="field-label">Action</label>
            <div className="mode-toggle" role="radiogroup" aria-label="Migration action">
              <button
                type="button"
                role="radio"
                aria-checked={mode === 'add'}
                className={`mode-option ${mode === 'add' ? 'active' : ''}`}
                onClick={() => setMode('add')}
              >
                Add key
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mode === 'delete'}
                className={`mode-option ${mode === 'delete' ? 'active' : ''}`}
                onClick={() => setMode('delete')}
              >
                Delete key
              </button>
            </div>

            <label className="field-label">Preference key</label>
            <input
              type="text"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="e.g. theme"
              autoFocus
            />

            {mode === 'add' && (
              <>
                <label className="field-label">Value</label>
                <input
                  type="text"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder="e.g. dark"
                />
              </>
            )}

            <p className="muted xsmall">
              {mode === 'add' ? (
                <>
                  Sets <code>{trimmedKey || 'key'}</code> on each user (overwriting
                  any existing value). Users already set to this value are skipped.
                </>
              ) : (
                <>
                  Removes <code>{trimmedKey || 'key'}</code> from each user. Users
                  without the key are skipped.
                </>
              )}{' '}
              This permanently rewrites each user's prefs object.
            </p>
          </div>
        )}

        {phase === 'running' && (
          <div className="modal-body">
            <p>
              Migrating {done} / {userCount}…
            </p>
            <div className="progress">
              <div
                className="progress-bar"
                style={{ width: `${(done / userCount) * 100}%` }}
              />
            </div>
          </div>
        )}

        {phase === 'done' && (
          <div className="modal-body">
            <div className="result-summary">
              <span className="badge badge-ok">{summary.ok} updated</span>
              <span className="badge badge-neutral">{summary.skip} skipped</span>
              {summary.err > 0 && (
                <span className="badge badge-off">{summary.err} failed</span>
              )}
            </div>
            <div className="result-list">
              {results.map((r) => (
                <div className="result-row" key={r.id}>
                  <span className="result-name">{r.name}</span>
                  {r.status === 'ok' && (
                    <span className="muted small">{r.detail}</span>
                  )}
                  {r.status === 'skip' && (
                    <span className="muted small">{r.detail}</span>
                  )}
                  {r.status === 'error' && (
                    <span className="error-text small">{r.error}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="modal-foot">
          {phase === 'config' && (
            <>
              <button className="btn btn-ghost" onClick={onClose}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={apply} disabled={!canApply}>
                {mode === 'add' ? 'Add to' : 'Remove from'} {userCount} user{plural}
              </button>
            </>
          )}
          {phase === 'running' && (
            <button className="btn" disabled>
              Working…
            </button>
          )}
          {phase === 'done' && (
            <button className="btn btn-primary" onClick={onDone}>
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
