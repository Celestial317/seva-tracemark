import type { ReactNode } from 'react'

export function Logo() {
  return (
    <span className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
      <img src="/favicon.svg" alt="" className="h-7 w-7" />TraceMark
    </span>
  )
}

export function Notice({ kind = 'bad', children }: { kind?: 'bad' | 'ok' | 'warn'; children: ReactNode }) {
  const tone = { bad: 'border-omr bg-omr-tint text-omr-dark', ok: 'border-ok bg-ok-tint text-ok', warn: 'border-warn bg-warn-tint text-warn' }[kind]
  return <div role={kind === 'ok' ? 'status' : 'alert'} className={`rounded-md border px-4 py-3 ${tone}`}>{children}</div>
}

export function Bubble({ on, children, tone = 'pen' }: { on: boolean; children?: ReactNode; tone?: 'pen' | 'omr' }) {
  const fill = tone === 'omr' ? 'border-omr bg-omr text-white' : 'border-pen bg-pen text-white'
  return (
    <span className={`grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full border font-mono text-[11px] font-medium leading-none ${on ? fill : 'border-omr-line text-omr'}`}>
      {children}
    </span>
  )
}

export const VERSIONS = ['O', 'A', 'B', 'C']
export const VERSION_NAME: Record<string, string> = { O: 'original', A: 'new wording', B: 'new numbers', C: 'new option order' }

/** A centre's fingerprint drawn as a filled-in answer sheet: one row per question. */
export function OmrSheet({ code }: { code: string }) {
  const half = Math.ceil(code.length / 2)
  return (
    <div role="img" aria-label={`Fingerprint ${code}`} className="flex gap-4">
      {[0, half].map((start) => (
        <div key={start} className="space-y-1">
          {[...code.slice(start, start + half)].map((v, i) => (
            <div key={i} className="flex items-center gap-1">
              <span className="w-5 pr-0.5 text-right font-mono text-xs text-muted">{start + i + 1}</span>
              {VERSIONS.map((x) => <Bubble key={x} on={x === v}>{x}</Bubble>)}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
