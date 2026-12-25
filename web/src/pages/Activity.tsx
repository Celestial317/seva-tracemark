import { useEffect, useState } from 'react'
import { listAudit, ROLE_NAME, when, type AuditRow } from '../api'
import { Notice } from '../components/ui'

export default function Activity() {
  const [rows, setRows] = useState<AuditRow[]>([])
  const [error, setError] = useState('')
  useEffect(() => { listAudit().then((r) => setRows(r.events)).catch((e) => setError(e.message)) }, [])
  return (
    <div className="space-y-6">
      <div><h1>Activity</h1><p className="mt-1 text-muted">The last 200 events, newest first.</p></div>
      {error && <Notice>{error}</Notice>}
      <section className="sheet overflow-x-auto">
        <table className="w-full min-w-[640px]">
          <thead><tr><th className="th">When</th><th className="th">Who</th><th className="th">Action</th><th className="th">Centre</th><th className="th">Detail</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="td whitespace-nowrap text-muted">{when(r.at)}</td>
                <td className="td">{r.username} <span className="text-sm text-muted">{ROLE_NAME[r.role]}</span></td>
                <td className="td font-medium first-letter:uppercase">{r.action}</td>
                <td className="td font-mono">{r.centre_id}</td>
                <td className="td text-muted">{r.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}
