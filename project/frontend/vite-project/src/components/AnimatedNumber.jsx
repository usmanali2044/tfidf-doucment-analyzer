import { useEffect } from 'react'
import { useMotionValue, useTransform, animate, motion } from 'framer-motion'

// Counts up smoothly to `value` whenever it changes.
export default function AnimatedNumber({ value, duration = 1.1 }) {
  const mv = useMotionValue(0)
  const rounded = useTransform(mv, (v) => Math.round(v).toLocaleString())

  useEffect(() => {
    const controls = animate(mv, value, { duration, ease: [0.22, 1, 0.36, 1] })
    return controls.stop
  }, [value, duration, mv])

  return <motion.span>{rounded}</motion.span>
}
