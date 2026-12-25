import { useEffect, useState } from 'react'
import { createPapers, listPapers, ROLE_NAME, save, type CreatedCentre } from '../api'
import { Notice, OmrSheet, VERSION_NAME, VERSIONS } from '../components/ui'

type Row = Pick<CreatedCentre, 'id' | 'city' | 'code'> & Partial<Pick<CreatedCentre, 'keys'>>

export default function Papers() {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    listPapers().then((r) => setRows(r.centres.map((c) => ({ id: c.id, city: c.city, code: c.code! })))).catch((e) => setError(e.message))
  }, [])

  const fresh = rows?.some((r) => r.keys)

  async function create() {
    if (rows?.length && !confirm('Create new papers? The current papers and their keys stop working, and photos of them can no longer be traced.')) return
    setBusy(true)
    setError('')
    try { setRows((await createPapers()).centres) } catch (e) { setError((e as Error).message) }
    setBusy(false)
  }

  function saveKeys() {
    save('tracemark-keys.txt', rows!.map((r) => `${r.id} ${r.city}\n${r.keys!.map((k) => `  ${ROLE_NAME[k.role]}: ${k.key}`).join('\n')}`).join('\n\n') + '\n')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1>Papers</h1>
          <p className="mt-1 max-w-[62ch] text-muted">One encrypted paper per centre. The filled bubbles show which version of each question that centre was given.</p>
        </div>
        {!!rows?.length && <button className="btn-line" onClick={create} disabled={busy}>{busy ? 'Creating…' : 'Create new papers'}</button>}
      </div>
      {error && <Notice>{error}</Notice>}
      {fresh && (
        <Notice kind="warn">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span><b>The keys are shown only now.</b> Give each holder their own key before you leave this page.</span>
            <button className="btn-line btn-sm text-pen" onClick={saveKeys}>Save all keys</button>
          </div>
        </Notice>
      )}
      {rows?.length === 0 && (
        <div className="sheet px-6 py-14 text-center">
          <h2>No papers yet</h2>
          <p className="mb-5 mt-1 text-muted">Create a paper for each of the 5 centres. You will get 3 keys per paper.</p>
          <button className="btn-main" onClick={create} disabled={busy}>{busy ? 'Creating…' : 'Create 5 papers'}</button>
        </div>
      )}
      {!!rows?.length && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((r) => (
              <section key={r.id} className="sheet p-5">
                <h2>{r.city} <span className="font-mono text-sm font-medium text-muted">{r.id}</span></h2>
                <div className="mt-4"><OmrSheet code={r.code} /></div>
                {r.keys && (
                  <dl className="mt-5 border-t border-line pt-3">
                    {r.keys.map((k) => (
                      <div key={k.role} className="flex items-center justify-between py-1">
                        <dt className="text-sm text-muted">{ROLE_NAME[k.role]}</dt>
                        <dd className="select-all font-mono font-medium">{k.key}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </section>
            ))}
          </div>
          <p className="text-sm text-muted">{VERSIONS.map((v) => `${v}: ${VERSION_NAME[v]}`).join(', ')}. Nothing about the fingerprint is printed on the paper.</p>
        </>
      )}
    </div>
  )
}
