import { Client, Account, OAuthProvider } from 'appwrite'

export const config = {
  endpoint: 'https://fra.cloud.appwrite.io/v1',
  projectId: '687e18440003e117beca',
  oauthProvider: 'oidc',
  // We only need to read and write user preferences — request nothing else.
  // The set of projects these scopes apply to is chosen by the user during the
  // console OAuth consent and carried in the token's `authorization_details`.
  oauthScopes: ['project:users.read', 'project:users.write', 'project:project.read'],
}

// Resolve the configured provider string to an OAuthProvider enum value when
// possible, otherwise fall back to the raw string (Appwrite accepts the id).
export function resolveProvider(id) {
  const match = Object.values(OAuthProvider).find(
    (v) => String(v).toLowerCase() === String(id).toLowerCase(),
  )
  return match || id
}

// Web client SDK instance, scoped to the console project for the auth flow
// (OAuth sign-in, session creation, account lookup, JWT minting).
export const client = new Client()
  .setEndpoint(config.endpoint)
  .setProject(config.projectId)

export const account = new Account(client)

export { OAuthProvider }
