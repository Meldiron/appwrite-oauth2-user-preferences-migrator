import { account } from './appwrite'

// Holds the bearer access token used to authenticate admin (node-appwrite)
// calls: the provider access token of the current session (the token issued by
// the upstream Appwrite OAuth provider). Cached after the first read; refreshed
// on demand (e.g. after an auth failure) and cleared on logout.
const KEY = 'aw_access_token'
let cached = sessionStorage.getItem(KEY) || null
let inflight = null

export function setAccessToken(token) {
  cached = token || null
  if (token) sessionStorage.setItem(KEY, token)
  else sessionStorage.removeItem(KEY)
}

export function clearAccessToken() {
  cached = null
  inflight = null
  sessionStorage.removeItem(KEY)
}

/**
 * Returns the bearer access token for admin calls: the providerAccessToken of
 * the current session, read via account.getSession('current').
 */
export async function getAccessToken() {
  if (cached) return cached
  if (!inflight) {
    inflight = account
      .getSession('current')
      .then((session) => {
        setAccessToken(session.providerAccessToken)
        return session.providerAccessToken
      })
      .finally(() => {
        inflight = null
      })
  }
  return inflight
}
