import { motion } from 'framer-motion'

import { Link } from 'react-router-dom'

import { Check, X, ClipboardCheck } from 'lucide-react'

import AlertBadge from './AlertBadge'

import { normalizeAlertPriority } from '../../utils/alertPriority'

import { useRelativeTime } from '../../hooks/useRelativeTime'



export default function AlertCard({

  alerte,

  onTraiter,

  onApprouverCommande,

  onRefuserCommande,

  validationBusy,

}) {

  const priorite = normalizeAlertPriority(alerte)

  const urgent = priorite === 'URGENTE'

  const timeLabel = useRelativeTime(alerte.date_alerte)

  const isValidationCommande = alerte.type === 'validation_commande'

  const commandeId = alerte.id_commande_liee



  return (

    <motion.article

      initial={{ opacity: 0, y: -8 }}

      animate={{ opacity: 1, y: 0 }}

      transition={{ duration: 0.25 }}

      className={`panel-card p-4 flex gap-3 min-h-touch hover:border-primary/40 ${

        urgent ? 'animate-warning-glow' : ''

      }`}

    >

      <AlertBadge alerte={alerte} />

      <div className="flex-1 min-w-0">

        <p className="text-sm text-on-surface leading-snug">{alerte.message}</p>

        <p className="data-mono text-xs text-on-surface-variant mt-1">

          {alerte.agent_source} • {alerte.destinataire}

        </p>

        <p className="data-mono text-[10px] text-outline mt-1">{timeLabel}</p>

        {alerte.statut_traitement && (

          <p className="data-mono text-[10px] text-primary mt-1">

            Statut : {alerte.statut_traitement}

          </p>

        )}

        {alerte.actions_realisees?.length > 0 && (

          <ul className="mt-2 space-y-1 border-l-2 border-primary/40 pl-2">

            {alerte.actions_realisees.map((a, i) => (

              <li key={i} className="text-[11px] text-on-surface-variant">

                <span className="text-primary">{a.agent}</span> — {a.action}

              </li>

            ))}

          </ul>

        )}



        {isValidationCommande && alerte.statut !== 'traitee' && commandeId && (

          <div className="mt-3 flex flex-wrap gap-2">

            <button

              type="button"

              className="btn-primary !h-9 !min-h-[36px] !px-3 text-xs flex items-center gap-1"

              disabled={validationBusy === commandeId}

              onClick={() => onApprouverCommande?.(commandeId)}

            >

              <Check size={14} />

              Approuver

            </button>

            <button

              type="button"

              className="btn-ghost !h-9 !min-h-[36px] !px-3 text-xs flex items-center gap-1"

              disabled={validationBusy === commandeId}

              onClick={() => onRefuserCommande?.(commandeId, alerte)}

            >

              <X size={14} />

              Refuser

            </button>

            <Link

              to="/validations"

              className="btn-ghost !h-9 !min-h-[36px] !px-3 text-xs flex items-center gap-1"

            >

              <ClipboardCheck size={14} />

              Validations

            </Link>

          </div>

        )}



        {onTraiter && alerte.statut !== 'traitee' && !isValidationCommande && (

          <button

            type="button"

            onClick={() => onTraiter(alerte.id_alerte)}

            className="mt-3 btn-ghost !h-10 !min-h-[40px] text-xs"

          >

            Marquer comme traitée

          </button>

        )}

      </div>

    </motion.article>

  )

}


