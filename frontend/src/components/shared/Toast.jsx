import { motion, AnimatePresence } from 'framer-motion'

export default function Toast({ message, variant = 'success', visible }) {
  return (
    <AnimatePresence>
      {visible && message && (
        <motion.div
          initial={{ opacity: 0, y: 16, x: 16 }}
          animate={{ opacity: 1, y: 0, x: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.25 }}
          className={`fixed bottom-20 lg:bottom-6 right-4 z-[100] px-4 py-3 rounded-panel border text-sm font-mono shadow-lg ${
            variant === 'success'
              ? 'bg-success/15 border-success/40 text-success'
              : 'bg-surface-container border-outline-variant text-on-surface'
          }`}
          role="status"
        >
          {message}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
