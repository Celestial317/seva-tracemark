export type Role = 'authority' | 'superintendent' | 'observer' | 'investigator'
export type User = { id: number; username: string; name: string; role: Role; centre_id: string | null; active: boolean }
export type Slot = { role: Role; submitted: boolean; by: string | null; expires_in: number | null }
export type Release = { slots: Slot[]; ready: boolean; locked_for: number }
export type Centre = Release & { id: string; city: string; code?: string }
export type CreatedCentre = { id: string; city: string; code: string; keys: { role: Role; key: string }[] }
export type TraceQuestion = { number: number; version: string; label: string; probability: number; centres: string[] }
export type TraceResult = {
  status: 'traced' | 'inconclusive' | 'retake'
  case_id?: number
  message?: string
  questions_read?: number
  page_total?: number
  top: { centre: string; city: string; confidence: string; margin: number } | null
  ranking: { centre: string; city: string; bar: number; label: string }[]
  questions: TraceQuestion[]
  ocr?: { text: string; confidence: number; lines: number }
}
export type CaseRow = { id: number; at: number; username: string; status: string; centre_id: string | null; confidence: string | null }
export type AuditRow = { id: number; at: number; username: string; role: Role; action: string; centre_id: string | null; detail: string }

export const ROLE_NAME: Record<Role, string> = {
  authority: 'Authority', superintendent: 'Superintendent', observer: 'Observer', investigator: 'Investigator',
}

// The session belongs to this tab and ends when it closes.
const TOKEN = 'tracemark-token'
export const hasToken = () => !!sessionStorage.getItem(TOKEN)
export const setToken = (t: string | null) => (t ? sessionStorage.setItem(TOKEN, t) : sessionStorage.removeItem(TOKEN))

let onSignedOut = () => {}
export const whenSignedOut = (fn: () => void) => { onSignedOut = fn }

async function call(method: string, path: string, body?: unknown): Promise<Response> {
  const token = sessionStorage.getItem(TOKEN)
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}
  const form = body instanceof FormData
  if (body && !form) headers['Content-Type'] = 'application/json'
  let r: Response
  try {
    r = await fetch(`/api${path}`, { method, headers, body: form ? body : body ? JSON.stringify(body) : undefined })
  } catch {
    throw new Error('Cannot reach the TraceMark server. Check that it is running.')
  }
  if (r.ok) return r
  if (r.status === 401 && token) { setToken(null); onSignedOut() }
  let msg = `The server could not complete this (${r.status}).`
  try {
    const { detail } = await r.json()
    if (typeof detail === 'string') msg = detail
    else if (Array.isArray(detail)) msg = detail.map((d) => `${d.loc?.at(-1)}: ${d.msg}`).join('. ')
  } catch { /* keep the default message */ }
  throw new Error(msg)
}
const json = <T,>(method: string, path: string, body?: unknown): Promise<T> => call(method, path, body).then((r) => r.json())

export const login = (username: string, password: string) =>
  json<{ token: string; user: User }>('POST', '/auth/login', { username, password })
export const logout = () => call('POST', '/auth/logout')
export const me = () => json<User>('GET', '/auth/me')
export const changePassword = (current: string, next: string) => call('POST', '/auth/password', { current, new: next })

export const listUsers = () => json<{ users: User[]; centres: { id: string; city: string }[] }>('GET', '/users')
export const addUser = (u: { username: string; name: string; role: Role; centre_id: string | null; password: string }) =>
  json<User>('POST', '/users', u)
export const editUser = (id: number, patch: { active?: boolean; password?: string }) => json<User>('PATCH', `/users/${id}`, patch)
export const listAudit = () => json<{ events: AuditRow[] }>('GET', '/audit')

export const listPapers = () => json<{ created: boolean; centres: Centre[] }>('GET', '/papers')
export const createPapers = () => json<{ centres: CreatedCentre[] }>('POST', '/papers/create', { centres: 5 })
export const submitKey = (centre: string, key: string) => json<Release>('POST', `/papers/${centre}/key`, { key })
export const openPaper = (centre: string) => call('POST', `/papers/${centre}/open`).then((r) => r.blob())

export const traceImage = (file: File) => {
  const fd = new FormData()
  fd.append('image', file)
  return json<TraceResult>('POST', '/trace', fd)
}
export const listCases = () => json<{ cases: CaseRow[] }>('GET', '/cases')
export const getCase = (id: number) => json<{ result: TraceResult }>('GET', `/cases/${id}`)

export function save(name: string, text: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  URL.revokeObjectURL(url)
}
export const when = (at: number) => new Date(at * 1000).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
