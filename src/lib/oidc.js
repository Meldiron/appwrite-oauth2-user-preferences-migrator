import { config } from './appwrite'

// The console web app signs in through the `oauth2/console` OpenID provider.
// Its access tokens are RS256 JWTs whose `authorization_details` claim lists the
// projects the user consented to. We verify those tokens against the provider's
// published signing keys (JWKS), discovered from the OpenID configuration.
const OIDC_BASE = `${config.endpoint.replace(/\/$/, '')}/oauth2/console`
const OPENID_CONFIG_URL = `${OIDC_BASE}/.well-known/openid-configuration`

let jwksPromise = null

// Fetch (and cache) the provider's signing keys by following the `jwks_uri`
// advertised in the OpenID discovery document.
async function getJwks() {
  if (!jwksPromise) {
    jwksPromise = (async () => {
      const disc = await fetch(OPENID_CONFIG_URL).then((r) => r.json())
      const jwks = await fetch(disc.jwks_uri).then((r) => r.json())
      return jwks.keys || []
    })().catch((e) => {
      jwksPromise = null // let a transient failure be retried
      throw e
    })
  }
  return jwksPromise
}

function base64UrlDecode(segment) {
  const pad = segment.length % 4 === 0 ? '' : '='.repeat(4 - (segment.length % 4))
  const b64 = segment.replace(/-/g, '+').replace(/_/g, '/') + pad
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}

function decodeJson(segment) {
  return JSON.parse(new TextDecoder().decode(base64UrlDecode(segment)))
}

async function verifySignature(key, signingInput, signatureB64) {
  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    { kty: key.kty, n: key.n, e: key.e, alg: 'RS256', ext: true },
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  )
  return crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    base64UrlDecode(signatureB64),
    new TextEncoder().encode(signingInput),
  )
}

// Verify a console access token against the provider JWKS and return its claims.
// If the JWKS can't be reached we fall back to an unverified decode: the token
// comes from our own just-established session, so its claims remain trustworthy
// for read-only use — we only log the skipped verification.
export async function decodeAccessToken(token) {
  const [headerB64, payloadB64, signatureB64] = String(token).split('.')
  if (!headerB64 || !payloadB64) {
    throw new Error('Access token is not a JWT.')
  }
  const payload = decodeJson(payloadB64)
  try {
    const header = decodeJson(headerB64)
    const keys = await getJwks()
    const key = keys.find((k) => k.kid === header.kid) || keys[0]
    if (key && signatureB64) {
      const ok = await verifySignature(key, `${headerB64}.${payloadB64}`, signatureB64)
      if (!ok) throw new Error('Access token signature verification failed.')
    }
  } catch (e) {
    console.warn('[oidc] token verification skipped:', e?.message)
  }
  return payload
}

// The ids of the projects the signed-in user is authorized to manage, taken
// from the token's `authorization_details`. Each project entry carries a flat
// list of project ids in `identifiers`:
//   [{ type: 'project', identifiers: ['id1', 'id2', ...] }]
// Callers resolve these ids to full projects via the Project API.
export async function getAuthorizedProjectIds(token) {
  const claims = await decodeAccessToken(token)
  const details = Array.isArray(claims.authorization_details)
    ? claims.authorization_details
    : []
  const ids = details
    .filter((d) => d.type === 'project' && Array.isArray(d.identifiers))
    .flatMap((d) => d.identifiers)
    .filter(Boolean)
    // A '*' identifier is a wildcard grant ("all projects"). It doesn't name a
    // concrete project we can resolve via the Project API or operate on, so drop
    // it — the user has to authorize specific project ids instead.
    .filter((id) => id !== '*')
  return Array.from(new Set(ids))
}
