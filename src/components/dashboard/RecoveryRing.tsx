import { useId } from 'react'
import { ZONE_HEX } from './_shared'

type Zone = 'green' | 'amber' | 'red'

const ZONE_LABEL: Record<Zone, string> = {
  green: 'Optimal',
  amber: 'Fair',
  red: 'Low',
}

interface RecoveryRingProps {
  score: number
  zone: Zone
  size?: number
}

/**
 * SVG radial recovery gauge: 260° arc with rounded caps, soft zone-colored
 * glow behind the arc, a hairline inner track, 40px+ tabular score, and a
 * zone-colored label chip (10% tone bg) below.
 */
export function RecoveryRing({ score, zone, size = 160 }: RecoveryRingProps) {
  const clamped = Math.max(0, Math.min(100, score))
  const shown = Math.round(clamped)
  const label = ZONE_LABEL[zone]
  const color = ZONE_HEX[zone]
  const glowId = useId()

  const stroke = Math.max(8, size * 0.085)
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const arc = 260 / 360 // visible fraction of the circle
  const cx = size / 2
  // Rotate so the 100° gap is centered at the bottom (90°).
  const rotation = `rotate(140 ${cx} ${cx})`

  return (
    <div className="flex w-full flex-col items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={`Recovery score ${shown} out of 100, zone ${label}`}
      >
        <defs>
          <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={color} stopOpacity={0.1} />
            <stop offset="60%" stopColor={color} stopOpacity={0.05} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </radialGradient>
        </defs>
        {/* soft zone glow behind the arc */}
        <circle cx={cx} cy={cx} r={cx} fill={`url(#${glowId})`} />
        {/* hairline inner track */}
        <circle
          cx={cx}
          cy={cx}
          r={Math.max(1, r - stroke / 2 - 4)}
          fill="none"
          stroke="#27272a" // zinc-800
          strokeWidth={1}
          opacity={0.6}
        />
        {/* track */}
        <circle
          cx={cx}
          cy={cx}
          r={r}
          fill="none"
          stroke="#27272a" // zinc-800
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${arc * c} ${c}`}
          transform={rotation}
          opacity={0.7}
        />
        {/* value arc */}
        <circle
          cx={cx}
          cy={cx}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(clamped / 100) * arc * c} ${c}`}
          transform={rotation}
        />
        <text
          x={cx}
          y={cx}
          textAnchor="middle"
          dominantBaseline="central"
          fill="#fafafa" // zinc-50
          fontSize={Math.max(40, size * 0.27)}
          fontWeight={600}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {shown}
        </text>
      </svg>
      <span
        className="-mt-2 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
        style={{ color, backgroundColor: `${color}1a` }}
      >
        {label}
      </span>
    </div>
  )
}
