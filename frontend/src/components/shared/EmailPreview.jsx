import { useState } from 'react'

import { ChevronDown, ChevronUp, Mail, AlertCircle, CheckCircle2 } from 'lucide-react'



const STATUS_LABELS = {

  envoye: { label: 'Email envoyé', icon: CheckCircle2, className: 'text-success' },

  simule: { label: 'Aperçu email (non envoyé)', icon: Mail, className: 'text-outline' },

  echec: { label: 'Échec envoi email', icon: AlertCircle, className: 'text-error' },

}



export default function EmailPreview({ notification, defaultOpen = false }) {

  const [open, setOpen] = useState(defaultOpen)

  if (!notification) return null



  const status = STATUS_LABELS[notification.statut] || STATUS_LABELS.simule

  const StatusIcon = status.icon



  return (

    <div className="rounded-tactical border border-outline-variant/60 overflow-hidden">

      <button

        type="button"

        onClick={() => setOpen((v) => !v)}

        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left bg-surface-container-low hover:bg-surface-container-high transition-colors"

      >

        <span className={`flex items-center gap-2 text-xs ${status.className}`}>

          <StatusIcon size={14} />

          {status.label}

          {' — '}

          <span className="text-on-surface">{notification.destinataire}</span>

        </span>

        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}

      </button>

      {open && (

        <div className="px-3 py-3 space-y-2 bg-surface-container-lowest text-xs">

          <p className="data-mono text-primary font-semibold">{notification.sujet}</p>

          <pre className="whitespace-pre-wrap text-on-surface-variant font-sans leading-relaxed">

            {notification.corps}

          </pre>

          {notification.statut === 'simule' && (

            <p className="data-mono text-[10px] text-outline pt-1 border-t border-outline-variant/40">

              Configurez SMTP dans le fichier .env du backend pour recevoir les emails.

            </p>

          )}

          {notification.statut === 'echec' && notification.erreur_envoi && (

            <p className="data-mono text-[10px] text-error pt-1 border-t border-error/30">

              {notification.erreur_envoi}

            </p>

          )}

        </div>

      )}

    </div>

  )

}


