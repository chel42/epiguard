import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'

const colorMap = {
  red: { label: 'text-error', value: 'text-error', critical: true },
  orange: { label: 'text-tertiary', value: 'text-on-surface', critical: false },
  blue: { label: 'text-primary', value: 'text-on-surface', critical: false },
  green: { label: 'text-success', value: 'text-on-surface', critical: false },
}

function AnimatedNumber({ value, duration = 2000 }) {
  const [display, setDisplay] = useState(0)
  useEffect(() => {
    const target = Number(value) || 0
    const start = performance.now()
    const tick = (now) => {
      const elapsed = now - start
      const progress = Math.min(elapsed / duration, 1)
      const eased = 1 - (1 - progress) ** 3
      setDisplay(Math.floor(eased * target))
      if (progress < 1) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, [value, duration])
  return <span>{display}</span>
}

export default function StatCard({
  icon: Icon,
  label,
  value,
  trend,
  color = 'blue',
  critical = false,
  onClick,
  to,
  compact = false,
}) {
  const navigate = useNavigate()
  const styles = colorMap[color] || colorMap.blue
  const trendColor =
    color === 'red'
      ? 'text-error'
      : color === 'orange' || color === 'warning'
        ? 'text-tertiary'
        : 'text-on-surface-variant'

  const handleClick = () => {
    if (onClick) onClick()
    else if (to) navigate(to)
  }

  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      onClick={handleClick}
      className={`panel-card w-full text-left p-4 flex flex-col justify-between min-h-touch hover:border-primary/40 transition-colors ${
        critical ? 'animate-warning-glow' : ''
      }`}
    >
      <p className={`label-caps text-[10px] ${styles.label}`}>{label}</p>
      <div className="mt-2 flex items-baseline gap-2">
        <span className={`font-display font-bold ${compact ? 'text-3xl lg:text-4xl' : 'text-3xl'} ${styles.value}`}>
          <AnimatedNumber value={value} />
        </span>
        {Icon && !compact && <Icon size={18} className={styles.value} aria-hidden />}
      </div>
      {trend && (
        <span className={`data-mono text-[11px] mt-1 block ${trendColor}`}>{trend}</span>
      )}
    </motion.button>
  )
}
