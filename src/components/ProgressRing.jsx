/**
 * Progress toward the target role: currentSkills against (currentSkills + missingSkills).
 * Note that currentSkills in the gap payload counts only the skills the role requires, so
 * the ring reads as "how much of this role do I already have".
 *
 * @param {{ current: number, total: number, size?: number, stroke?: number, label?: string }} props
 */
export function ProgressRing({ current, total, size = 132, stroke = 12, label = 'complete' }) {
  const safeTotal = Math.max(total, 0)
  const ratio = safeTotal === 0 ? 0 : Math.min(current / safeTotal, 1)
  const percent = Math.round(ratio * 100)
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - ratio)

  return (
    <div
      className="relative inline-flex items-center justify-center"
      role="img"
      aria-label={
        current + ' of ' + safeTotal + ' required skills, ' + percent + ' percent ' + label
      }
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-ink-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="text-brand-500 transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-2xl font-semibold text-ink-50">{percent}%</span>
        <span className="text-xs text-ink-400">
          {current} / {safeTotal} skills
        </span>
      </div>
    </div>
  )
}
