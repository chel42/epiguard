import { Mic, MicOff } from 'lucide-react'
import { motion } from 'framer-motion'

export default function VoiceButton({
  isListening,
  isSupported,
  onStart,
  onStop,
  compact = false,
}) {
  if (!isSupported) return null

  const sizeClass = compact ? 'w-[38px] h-[38px]' : 'w-[52px] h-[52px]'
  const iconSize = compact ? 18 : 24

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.95 }}
      onClick={isListening ? onStop : onStart}
      className={`flex-shrink-0 ${sizeClass} rounded-full flex items-center justify-center transition-colors border ${
        isListening
          ? 'bg-secondary-container text-white border-error animate-warning-glow'
          : 'bg-surface-container-high text-on-surface-variant border-outline-variant hover:border-primary/50'
      }`}
      aria-label={isListening ? 'Arrêter' : 'Parler'}
    >
      {isListening ? <MicOff size={iconSize} /> : <Mic size={iconSize} />}
    </motion.button>
  )
}
