import { Mic, MicOff } from 'lucide-react'
import { motion } from 'framer-motion'

export default function VoiceButton({
  isListening,
  isSupported,
  onStart,
  onStop,
}) {
  if (!isSupported) return null

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.95 }}
      onClick={isListening ? onStop : onStart}
      className={`flex-shrink-0 w-[52px] h-[52px] rounded-full flex items-center justify-center transition-colors border ${
        isListening
          ? 'bg-secondary-container text-white border-error animate-warning-glow'
          : 'bg-surface-container-high text-on-surface-variant border-outline-variant hover:border-primary/50'
      }`}
      aria-label={isListening ? 'Arrêter' : 'Parler'}
    >
      {isListening ? <MicOff size={24} /> : <Mic size={24} />}
    </motion.button>
  )
}
