import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft } from './icons.jsx'

/**
 * Animated back button.
 *  - The whole button has a subtle hover lift + tap spring.
 *  - On hover the arrow slides left and the label gets pulled toward it.
 *  - `to` overrides browser-back; defaults to navigate(-1).
 */
export default function BackButton({ to, label = 'Back' }) {
  const navigate = useNavigate()
  const go = () => (to ? navigate(to) : navigate(-1))

  return (
    <motion.button
      type="button"
      onClick={go}
      whileHover="hover"
      whileTap={{ scale: 0.96 }}
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ type: 'spring', stiffness: 360, damping: 26 }}
      className="group inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 shadow-sm transition-colors hover:border-army-400 hover:text-army-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-army-500 dark:hover:text-army-300"
    >
      <motion.span
        variants={{
          hover: { x: -3 },
          initial: { x: 0 },
        }}
        transition={{ type: 'spring', stiffness: 500, damping: 24 }}
        className="inline-flex"
      >
        <ArrowLeft size={14} />
      </motion.span>
      <motion.span
        variants={{
          hover: { x: -1 },
          initial: { x: 0 },
        }}
        transition={{ type: 'spring', stiffness: 500, damping: 24 }}
      >
        {label}
      </motion.span>
    </motion.button>
  )
}
