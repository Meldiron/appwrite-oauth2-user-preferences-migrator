// Browser shim for `undici`, aliased in vite.config.js.
//
// node-appwrite (a server SDK) imports { Agent, FormData, File, fetch } from
// 'undici'. undici is a Node HTTP stack and cannot run in a browser, so we map
// it to the native browser equivalents. This keeps node-appwrite working in the
// browser and drops undici (~400 kB) from the bundle.
//
// `Agent` is only used by setSelfSigned() (Node-only TLS); a no-op is fine since
// this app never calls it.

export const fetch = (...args) => globalThis.fetch(...args)
export const FormData = globalThis.FormData
export const File = globalThis.File

export class Agent {
  destroy() {}
}
