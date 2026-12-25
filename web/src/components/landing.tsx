// Drawings used only by the landing page
type P = { className?: string; size?: number }
const svg = (size: number, className?: string) => ({
  width: size, height: size, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, className,
})

export const Arrow = ({ className, size = 16 }: P) => (
  <svg {...svg(size, className)}><path d="M3 8h10M9 4l4 4-4 4" /></svg>
)
export const Lock = ({ className, size = 14 }: P) => (
  <svg {...svg(size, className)}><rect x="3" y="7" width="10" height="7" /><path d="M5 7V5a3 3 0 016 0v2" /></svg>
)
export const Doc = ({ className, size = 16 }: P) => (
  <svg {...svg(size, className)}><path d="M4 2h5l3 3v9H4zM9 2v3h3M6 8h4M6 11h4" /></svg>
)
export const Search = ({ className, size = 16 }: P) => (
  <svg {...svg(size, className)}><circle cx="7" cy="7" r="4" /><path d="M10 10l4 4" /></svg>
)

const VER_COLOR: Record<string, string> = { O: '#64748B', A: '#0E7490', B: '#7C3AED', C: '#F59E0B' }

export function Strip({ code, baseDelay = 0 }: { code: string; baseDelay?: number }) {
  return (
    <span className="inline-flex gap-[3px]">
      {code.split('').map((v, i) => (
        <span
          key={i}
          className="pop inline-flex h-[22px] w-[18px] items-center justify-center font-mono text-[9px] font-bold leading-none"
          style={{ background: VER_COLOR[v], color: v === 'C' ? '#1F2937' : '#fff', animationDelay: `${baseDelay + i * 35}ms` }}
        >
          {v}
        </span>
      ))}
    </span>
  )
}
