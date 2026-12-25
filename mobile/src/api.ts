import * as SecureStore from 'expo-secure-store'

export type Role = 'authority' | 'superintendent' | 'observer' | 'investigator'
export type User = { id: number; username: string; name: string; role: Role; centre_id: string | null; active: boolean }
export type Slot = { role: Role; submitted: boolean; by: string | null; expires_in: number | null }
export type Centre = { id: string; city: string; code?: string; slots: Slot[]; ready: boolean; locked_for: number }
export type CreatedCentre = { id: string; city: string; code: string; keys: { role: Role; key: string }[] }
export type TraceResult = {
  status: 'traced' | 'inconclusive' | 'retake'
  case_id?: number
  message?: string
  questions_read?: number
  page_total?: number
  top: { centre: string; city: string; confidence: string } | null
  ranking: { centre: string; city: string }[]
  questions: { number: number; version: string; label: string; centres: string[] }[]
}
export type CaseRow = { id: number; at: number; username: string; status: string; centre_id: string | null; confidence: string | null }
export type AuditRow = { id: number; at: number; username: string; role: Role; action: string; centre_id: string | null; detail: string }

export const ROLE_NAME: Record<Role, string> = {
  authority: 'Authority', superintendent: 'Superintendent', observer: 'Observer', investigator: 'Investigator',
}

// ---------- saved server address and session (Android Keystore) ----------
let server = ''
let token: string | null = null
let onSignedOut = () => {}
export const whenSignedOut = (fn: () => void) => { onSignedOut = fn }

export async function restore() {
  server = (await SecureStore.getItemAsync('server')) ?? ''
  token = await SecureStore.getItemAsync('token')
  return { server, hasToken: !!token }
}
/** Accepts "192.168.1.5", "192.168.1.5:8080" or a full address. */
export async function setServer(input: string) {
  let s = input.trim().replace(/\/+$/, '')
  if (!/^https?:\/\//i.test(s)) s = `http://${s}${/:\d+$/.test(s) ? '' : ':8080'}`
  server = s
  await SecureStore.setItemAsync('server', s)
}
async function setToken(t: string | null) {
  token = t
  if (t) await SecureStore.setItemAsync('token', t)
  else await SecureStore.deleteItemAsync('token')
}

// ---------- requests ----------
const UNREACHABLE = 'Cannot reach the server. Check the address, and that this phone is on the same Wi-Fi.'

async function failure(status: number, text: string): Promise<Error> {
  if (status === 401 && token) { await setToken(null); onSignedOut() }
  try {
    const { detail } = JSON.parse(text)
    if (typeof detail === 'string') return new Error(detail)
    if (Array.isArray(detail)) return new Error(detail.map((d) => `${d.loc?.at(-1)}: ${d.msg}`).join('. '))
  } catch { /* not JSON */ }
  return new Error(`The server could not complete this (${status}).`)
}

async function call(method: string, path: string, body?: unknown): Promise<Response> {
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body) headers['Content-Type'] = 'application/json'
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), 15000)
  let r: Response
  try {
    r = await fetch(`${server}/api${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: abort.signal })
  } catch {
    throw new Error(UNREACHABLE)
  } finally {
    clearTimeout(timer)
  }
  if (!r.ok) throw await failure(r.status, await r.text())
  return r
}
const json = async <T,>(method: string, path: string, body?: unknown): Promise<T> => (await call(method, path, body)).json()

export async function login(username: string, password: string): Promise<User> {
  const r = await json<{ token: string; user: User }>('POST', '/auth/login', { username, password })
  await setToken(r.token)
  return r.user
}
export async function logout() {
  await call('POST', '/auth/logout').catch(() => {})
  await setToken(null)
}
export const me = () => json<User>('GET', '/auth/me')
export const changePassword = (current: string, next: string) => call('POST', '/auth/password', { current, new: next })
export const listUsers = () => json<{ users: User[]; centres: { id: string; city: string }[] }>('GET', '/users')
export const addUser = (u: { username: string; name: string; role: Role; centre_id: string | null; password: string }) => json<User>('POST', '/users', u)
export const editUser = (id: number, patch: { active?: boolean; password?: string }) => json<User>('PATCH', `/users/${id}`, patch)
export const listAudit = () => json<{ events: AuditRow[] }>('GET', '/audit')
export const listPapers = () => json<{ centres: Centre[] }>('GET', '/papers')
export const createPapers = () => json<{ centres: CreatedCentre[] }>('POST', '/papers/create', { centres: 5 })
export const submitKey = (centre: string, key: string) => call('POST', `/papers/${centre}/key`, { key })
export const listCases = () => json<{ cases: CaseRow[] }>('GET', '/cases')
export const getCase = (id: number) => json<{ result: TraceResult }>('GET', `/cases/${id}`)

/** The decrypted paper as a data URI. It is kept in memory and never written to the phone. */
export async function openPaper(centre: string): Promise<string> {
  const bytes = new Uint8Array(await (await call('POST', `/papers/${centre}/open`)).arrayBuffer())
  let bin = ''
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return `data:application/pdf;base64,${btoa(bin)}`
}

/** XMLHttpRequest streams the photo from its file URI; fetch would need it loaded into memory. */
export const traceImage = (uri: string, type: string) => new Promise<TraceResult>((resolve, reject) => {
  const form = new FormData()
  form.append('image', { uri, type, name: 'page.jpg' } as unknown as Blob)
  const x = new XMLHttpRequest()
  x.open('POST', `${server}/api/trace`)
  x.setRequestHeader('Authorization', `Bearer ${token}`)
  x.timeout = 120000
  x.onload = async () => (x.status === 200 ? resolve(JSON.parse(x.responseText)) : reject(await failure(x.status, x.responseText)))
  x.onerror = () => reject(new Error(UNREACHABLE))
  x.ontimeout = () => reject(new Error('The server took too long to read this photo. Try again.'))
  x.send(form)
})

export const when = (at: number) => {
  const d = new Date(at * 1000)
  return `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
}
