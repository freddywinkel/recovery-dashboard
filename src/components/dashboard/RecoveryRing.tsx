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
 * SVG radial recovery gauge: 260° arc, zone-colored value arc on a subtle
 * zinc track, big tabular score and zone label in the center.
 */
export function RecoveryRing({ score, zone, size = 160 }: RecoveryRingProps) {
  const clamped = Math.max(0, Math.min(100, score))
  const shown = Math.round(clamped)
  const label = ZONE_LABEL[zone]
  const color = ZONE_HEX[zone]

  const stroke = Math.max(8, size * 0.085)
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const arc = 260 / 360 // visible fraction of the circle
  const cx = size / 2
  // Rotate so the 100° gap is centered at the bottom (90°).
  const rotation = `rotate(140 ${cx} ${cx})`

  return (
    <div className="flex w-full items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={`Recovery score ${shown} out of 100, zone ${label}`}
      >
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
          fontSize={size * 0.27}
          fontWeight={600}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {shown}
        </text>
        <text
          x={cx}
          y={cx + size * 0.21}
          textAnchor="middle"
          fill={color}
          fontSize={Math.max(11, size * 0.085)}
          fontWeight={500}
        >
          {label}
        </text>
      </svg>
    </div>
  )
}
