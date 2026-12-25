import { useCallback, useEffect, useRef, useState } from 'react'
import { getCase, listCases, save, traceImage, when, type CaseRow, type TraceResult } from '../api'
import { Bubble, Notice } from '../components/ui'

function Evidence({ result }: { result: TraceResult }) {
  const cols = result.ranking.map((r) => r.centre).sort()
  const top = result.top?.centre
  const count = (c: string) => result.questions.filter((q) => q.centres.includes(c)).length
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px]">
        <thead>
          <tr>
            <th className="th">Version seen in the photo</th>
            {cols.map((c) => <th key={c} className={`px-2 py-2.5 text-center font-mono text-sm font-medium ${c === top ? 'bg-omr text-white' : 'text-muted'}`}>{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {result.questions.map((q) => (
            <tr key={q.number}>
              <td className="td"><span className="inline-block w-10 font-mono">Q{q.number}</span>{q.label}</td>
              {cols.map((c) => {
                const on = q.centres.includes(c)
                return <td key={c} className={`td px-2 ${c === top ? 'bg-omr-tint' : ''}`}><span className="flex justify-center"><Bubble on={on} tone={c === top ? 'omr' : 'pen'} /><span className="sr-only">{on ? 'match' : 'no match'}</span></span></td>
              })}
            </tr>
          ))}
          <tr className="font-semibold">
            <td className="td">Matches</td>
            {cols.map((c) => <td key={c} className={`td px-2 text-center font-mono ${c === top ? 'bg-omr-tint text-omr' : ''}`}>{count(c)}/{result.questions.length}</td>)}
          </tr>
        </tbody>
      </table>
    </div>
  )
}

function Result({ result }: { result: TraceResult }) {
  if (result.status !== 'traced' || !result.top) {
    return (
      <section className="sheet p-6">
        <h2 className="text-2xl">{result.status === 'retake' ? 'Retake the photo' : 'No centre named'}</h2>
        <p className="mt-2 max-w-[56ch] text-muted">
          {result.status === 'retake' ? result.message
            : `${result.questions_read} question${result.questions_read === 1 ? '' : 's'} could be read, which is not enough to name a centre safely. Photograph the whole page, flat and in good light.`}
        </p>
      </section>
    )
  }
  return (
    <section className="sheet overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-4 p-6">
        <div>
          <p className="text-muted">This page came from</p>
          <p className="text-4xl font-semibold tracking-tight">{result.top.city}</p>
          <p className="mt-1 text-muted"><span className="font-mono">{result.top.centre}</span>, {result.top.confidence.toLowerCase()} confidence, {result.questions_read} of {result.page_total} questions read</p>
        </div>
        <button className="btn-line" onClick={() => save(`tracemark-case-${result.case_id}.json`, JSON.stringify(result, null, 2), 'application/json')}>Save evidence</button>
      </div>
      <Evidence result={result} />
      <p className="border-t border-line px-6 py-3 text-sm text-muted">This is an investigative lead. An expert should confirm the matches before any action.</p>
    </section>
  )
}

export default function Trace() {
  const [file, setFile] = useState<File | null>(null)
  const [thumb, setThumb] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<TraceResult | null>(null)
  const [cases, setCases] = useState<CaseRow[]>([])
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)

  const load = useCallback(() => { listCases().then((r) => setCases(r.cases)).catch((e) => setError(e.message)) }, [])
  useEffect(load, [load])
  useEffect(() => {
    if (!file) { setThumb(''); return }
    const u = URL.createObjectURL(file)
    setThumb(u)
    return () => URL.revokeObjectURL(u)
  }, [file])

  const pick = (f?: File) => { if (f && !busy) { setFile(f); setResult(null); setError('') } }
  async function run() {
    setBusy(true)
    setError('')
    try { setResult(await traceImage(file!)); load() } catch (e) { setError((e as Error).message) }
    setBusy(false)
  }
  async function show(id: number) {
    setError('')
    try { setResult((await getCase(id)).result); setFile(null); window.scrollTo({ top: 0 }) } catch (e) { setError((e as Error).message) }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1>Trace a leak</h1>
        <p className="mt-1 text-muted">Upload a photo of the leaked page. Keep the page flat and fill the frame.</p>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className="space-y-3">
          <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
          <button
            className="sheet grid aspect-[4/5] w-full place-items-center overflow-hidden border-dashed border-omr-line p-3 hover:border-omr"
            onClick={() => input.current?.click()} disabled={busy}
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]) }}
          >
            {thumb ? <img src={thumb} alt="Page to trace" className="max-h-full max-w-full object-contain" />
              : <span><b className="block font-semibold text-omr">Choose a photo</b><span className="text-sm text-muted">or drop it here</span></span>}
          </button>
          <button className="btn-main w-full" onClick={run} disabled={!file || busy}>{busy ? 'Reading the page…' : 'Trace this page'}</button>
        </div>
        <div className="space-y-6">
          {error && <Notice>{error}</Notice>}
          {result && <Result result={result} />}
          {result?.ocr && (
            <details className="sheet px-5 py-3">
              <summary className="cursor-pointer font-medium">Text read from the photo</summary>
              <pre className="mt-3 whitespace-pre-wrap font-mono text-sm text-muted">{result.ocr.text}</pre>
            </details>
          )}
          <section className="sheet overflow-x-auto">
            <h2 className="px-4 pb-1 pt-4">Past traces</h2>
            {cases.length === 0 ? <p className="px-4 pb-5 text-muted">Traced photos will be listed here.</p> : (
              <table className="w-full">
                <thead><tr><th className="th">Case</th><th className="th">Result</th><th className="th">Traced by</th><th className="th">When</th></tr></thead>
                <tbody>
                  {cases.map((c) => (
                    <tr key={c.id}>
                      <td className="td"><button className="font-mono text-omr underline" onClick={() => show(c.id)}>#{c.id}</button></td>
                      <td className="td">{c.centre_id ? `${c.centre_id}, ${c.confidence?.toLowerCase()} confidence` : 'No centre named'}</td>
                      <td className="td">{c.username}</td>
                      <td className="td whitespace-nowrap text-muted">{when(c.at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
