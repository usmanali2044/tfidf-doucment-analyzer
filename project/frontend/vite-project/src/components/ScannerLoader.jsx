import { motion } from 'framer-motion'
import { ScanSearch } from './icons.jsx'

// A radar-style scanning animation: expanding pulse rings, a pulsing core,
// and an indeterminate sweeping progress bar.
export default function ScannerLoader({ progress }) {
  return (
    <div className="flex flex-col items-center gap-6 py-8">
      <div className="relative grid h-28 w-28 place-items-center">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="absolute inset-0 rounded-full border border-army-500/40"
            initial={{ scale: 0.4, opacity: 0.7 }}
            animate={{ scale: 1.5, opacity: 0 }}
            transition={{
              duration: 2.1,
              repeat: Infinity,
              delay: i * 0.7,
              ease: 'easeOut',
            }}
          />
        ))}
        <motion.span
          className="grid h-16 w-16 place-items-center rounded-full bg-army-600 text-white shadow-lg shadow-army-600/40"
          animate={{ scale: [1, 1.08, 1] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <ScanSearch size={26} />
        </motion.span>
      </div>

      <div className="text-center">
        <p className="font-medium">Scanning documents…</p>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          {progress || 'Working through your files'}
        </p>
      </div>

      <div className="relative h-1.5 w-64 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <motion.div
          className="absolute inset-y-0 w-1/3 rounded-full bg-army-500"
          animate={{ x: ['-120%', '360%'] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>
    </div>
  )
}
