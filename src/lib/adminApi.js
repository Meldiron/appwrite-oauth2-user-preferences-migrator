import { Client, Users, Project, Query } from 'node-appwrite'
import { config } from './appwrite'
import { getAccessToken, clearAccessToken } from './session'

// Admin operations run through the node-appwrite *server* SDK, authenticated
// with the access token from sign-in sent as `Authorization: Bearer <token>`.
// The token grants `project:users.read` / `project:users.write` on each project
// listed in its `authorization_details`; we target one such project by id.

async function buildClient(projectId) {
  const token = await getAccessToken()
  const c = new Client().setEndpoint(config.endpoint).setProject(projectId)
  c.addHeader('Authorization', `Bearer ${token}`)
  c.addHeader('X-Appwrite-Mode', `admin`)
  return c
}

// Run an admin call, refreshing the token once on an auth failure (the cached
// provider access token may have gone stale).
async function withClient(projectId, run) {
  try {
    return await run(await buildClient(projectId))
  } catch (e) {
    if (e?.code === 401) {
      clearAccessToken()
      return await run(await buildClient(projectId))
    }
    throw e
  }
}

/** Fetch a single project's detail (GET /project, scoped to `projectId`). */
export function getProject(projectId) {
  return withClient(projectId, (c) => new Project(c).get())
}

/** Paginated users for the selected project. Returns { total, users }. */
export function listUsers(projectId, { limit = 25, offset = 0, search = '' } = {}) {
  const queries = [Query.limit(limit), Query.offset(offset)]
  return withClient(projectId, (c) => {
    const users = new Users(c)
    return search ? users.list(queries, search) : users.list(queries)
  })
}

/** Latest prefs object for a single user. */
export function getUserPrefs(projectId, userId) {
  return withClient(projectId, (c) => new Users(c).getPrefs(userId))
}

/** Replace a user's prefs object (Appwrite replaces the whole object). */
export function updateUserPrefs(projectId, userId, prefs) {
  return withClient(projectId, (c) => new Users(c).updatePrefs(userId, prefs))
}

/** Collect every user across all pages (used by "select all"). */
export async function listAllUsers(projectId, { search = '', pageSize = 100 } = {}) {
  const all = []
  let offset = 0
  while (true) {
    const { users, total } = await listUsers(projectId, { limit: pageSize, offset, search })
    all.push(...users)
    offset += users.length
    if (users.length === 0 || all.length >= total || offset >= 5000) break
  }
  return all
}
