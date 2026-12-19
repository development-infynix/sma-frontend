import type { ReactNode } from 'react'

/** Every arc is drawn on a path counted as 100 long, so a share is its own length. */
const clamp = (share: number) => Math.min(100, Math.max(0, share))

/** Half a dial: how much of the target is reached, with a mark where an even pace would be today. */
export function Gauge({ share, pace, children }: { share: number; pace: number | null; children: ReactNode }) {
  const arc = 'M14 100 A86 86 0 0 1 186 100'
  return (
    <div className="dash-gauge">
      <svg viewBox="0 0 200 110" aria-hidden="true">
        <path className="dash-gauge__track" d={arc} />
        {share > 0 && <path className="dash-gauge__fill" d={arc} pathLength={100} strokeDasharray={`${clamp(share)} 200`} />}
        {pace !== null && <path className="dash-gauge__pace" d="M3 100 H25" transform={`rotate(${clamp(pace) * 1.8} 100 100)`} />}
      </svg>
      <div className="dash-gauge__middle">{children}</div>
    </div>
  )
}

/** A whole ring that fills up, with its figure inside. */
export function Ring({ share, children }: { share: number; children: ReactNode }) {
  return (
    <span className="dash-ring" data-done={share >= 100 || undefined}>
      <svg viewBox="0 0 72 72" aria-hidden="true">
        <circle className="dash-ring__track" cx="36" cy="36" r="30" />
        {share > 0 && <circle className="dash-ring__fill" cx="36" cy="36" r="30" pathLength={100} strokeDasharray={`${clamp(share)} 200`} />}
      </svg>
      <span>{children}</span>
    </span>
  )
}
