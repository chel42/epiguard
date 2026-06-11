import { useCallback, useEffect, useState } from 'react'

import { motion } from 'framer-motion'

import { Check, RefreshCw, X, ClipboardCheck, ExternalLink } from 'lucide-react'

import {

  approuverCommande,

  refuserCommande,

  activerDeclaration,

} from '../services/api'

import { useEpiGuard } from '../context/EpiGuardContext'

import { useOutbreak } from '../context/OutbreakContext'

import LoadingSpinner from '../components/shared/LoadingSpinner'

import EmptyState from '../components/shared/EmptyState'

import EmailPreview from '../components/shared/EmailPreview'

import RefuseCommandeModal from '../components/validations/RefuseCommandeModal'



function CommandeCard({ commande, onApprove, onRefuse, busy }) {

  const urgent = commande.type_commande === 'urgence'

  return (

    <article className="panel-card p-4 space-y-3">

      <div className="flex items-start justify-between gap-2">

        <div>

          <p className="font-display font-semibold text-sm text-on-surface">

            {commande.stock_nom}

          </p>

          <p className="data-mono text-xs text-on-surface-variant mt-1">

            {commande.quantite} {commande.unite} • {commande.fournisseur}

          </p>

        </div>

        <span

          className={`label-caps text-[10px] px-2 py-1 rounded-tactical border ${

            urgent

              ? 'bg-error-container/30 text-error border-error/40'

              : 'bg-tertiary-container/30 text-tertiary border-tertiary/40'

          }`}

        >

          {urgent ? 'Urgent' : 'Planifié'}

        </span>

      </div>

      <p className="data-mono text-[10px] text-outline">

        Proposé par {commande.proposed_by} • Réf. {commande.id_commande}

      </p>

      {commande.notes && (

        <p className="text-xs text-on-surface-variant border-l-2 border-primary pl-2">

          {commande.notes}

        </p>

      )}

      <EmailPreview notification={commande.notification} />

      <div className="flex gap-2 pt-1">

        <button

          type="button"

          className="btn-primary flex-1 flex items-center justify-center gap-2 !py-2"

          disabled={busy}

          onClick={() => onApprove(commande.id_commande)}

        >

          <Check size={16} />

          Approuver

        </button>

        <button

          type="button"

          className="btn-ghost flex-1 flex items-center justify-center gap-2 !py-2"

          disabled={busy}

          onClick={() => onRefuse(commande)}

        >

          <X size={16} />

          Refuser

        </button>

      </div>

    </article>

  )

}



function DeclarationCard({ declaration, onActivate, busy }) {

  const verdictColor =

    declaration.statut_validation === 'confirmee'

      ? 'text-success'

      : declaration.statut_validation === 'rejetee'

        ? 'text-error'

        : 'text-tertiary'



  return (

    <article className="panel-card p-4 space-y-3">

      <div>

        <p className="font-display font-semibold text-sm text-on-surface">

          {declaration.pathogene} — {declaration.ville}, {declaration.pays}

        </p>

        <p className={`data-mono text-xs mt-1 ${verdictColor}`}>

          Verdict : {declaration.statut_validation || 'brouillon'}

          {declaration.score_confiance ? ` (${declaration.score_confiance}%)` : ''}

        </p>

      </div>

      {declaration.verdict_message && (

        <p className="text-xs text-on-surface-variant">{declaration.verdict_message}</p>

      )}

      {declaration.elements_trouves?.length > 0 && (

        <ul className="text-[11px] text-on-surface-variant space-y-1 list-disc pl-4">

          {declaration.elements_trouves.slice(0, 3).map((el, i) => (

            <li key={i}>{el}</li>

          ))}

        </ul>

      )}

      {declaration.sources_web?.length > 0 && (

        <div className="space-y-1">

          <p className="label-caps text-[10px] text-outline">Sources web</p>

          {declaration.sources_web.slice(0, 3).map((s, i) => (

            <div key={i} className="text-[11px] text-on-surface-variant">

              {s.url ? (

                <a

                  href={s.url}

                  target="_blank"

                  rel="noopener noreferrer"

                  className="text-primary inline-flex items-center gap-1 hover:underline"

                >

                  {s.source || 'Source'}

                  <ExternalLink size={10} />

                </a>

              ) : (

                <span>{s.source}</span>

              )}

              {s.extrait && (

                <p className="text-outline mt-0.5 line-clamp-2">{s.extrait}</p>

              )}

            </div>

          ))}

        </div>

      )}

      {declaration.recommandation && (

        <p className="data-mono text-[10px] text-outline">

          Recommandation : {declaration.recommandation}

        </p>

      )}

      {['confirmee', 'incertaine'].includes(declaration.statut_validation) && (

        <button

          type="button"

          className="btn-primary w-full flex items-center justify-center gap-2 !py-2"

          disabled={busy}

          onClick={() => onActivate(declaration.id_declaration)}

        >

          <ClipboardCheck size={16} />

          Activer la surveillance

        </button>

      )}

    </article>

  )

}



export default function Validations() {

  const { showToast, refreshDashboard, refreshFeed, refreshValidations, validationsData, validationsCount } = useEpiGuard()

  const { refreshOutbreaks } = useOutbreak()

  const [loading, setLoading] = useState(true)

  const [busyId, setBusyId] = useState(null)

  const [refuseTarget, setRefuseTarget] = useState(null)



  const data = validationsData || { commandes: [], declarations: [] }



  const load = useCallback(async () => {

    setLoading(true)

    try {

      await refreshValidations?.()

    } finally {

      setLoading(false)

    }

  }, [refreshValidations])



  useEffect(() => {

    load()

  }, [load])



  const handleApprove = async (id) => {

    setBusyId(id)

    try {

      await approuverCommande(id)

      showToast('Commande approuvée — exécution en cours')

      refreshFeed?.()

      refreshDashboard?.()

      await refreshValidations?.()

    } catch (e) {

      console.error(e)

      showToast('Échec de l\'approbation')

    } finally {

      setBusyId(null)

    }

  }



  const handleRefuse = async (id, reason) => {

    setBusyId(id)

    try {

      await refuserCommande(id, reason)

      showToast('Commande refusée')

      refreshFeed?.()

      await refreshValidations?.()

    } catch (e) {

      console.error(e)

      showToast('Échec du refus')

    } finally {

      setBusyId(null)

    }

  }



  const handleActivate = async (id) => {

    setBusyId(id)

    try {

      await activerDeclaration(id)

      showToast('Épidémie activée — contexte mis à jour')

      await refreshOutbreaks?.()

      refreshDashboard?.()

      await refreshValidations?.()

    } catch (e) {

      console.error(e)

      showToast('Activation impossible')

    } finally {

      setBusyId(null)

    }

  }



  const total = validationsCount ?? 0



  return (

    <motion.div

      initial={{ opacity: 0 }}

      animate={{ opacity: 1 }}

      className="pb-4 max-w-3xl lg:mx-auto w-full"

    >

      <div className="px-4 lg:px-margin-desktop py-4 flex items-center justify-between border-b border-outline-variant">

        <div>

          <h2 className="font-display text-headline-lg-mobile text-primary flex items-center gap-2">

            Validations

            {total > 0 && (

              <span className="bg-tertiary-container text-tertiary label-caps text-[10px] px-2 py-0.5 rounded-tactical">

                {total}

              </span>

            )}

          </h2>

          <p className="label-caps text-on-surface-variant mt-1">

            Commandes stock & déclarations épidémie

          </p>

        </div>

        <button

          type="button"

          onClick={load}

          className="btn-ghost !w-12 !px-0 flex items-center justify-center"

          aria-label="Actualiser"

        >

          <RefreshCw size={20} />

        </button>

      </div>



      {loading ? (

        <div className="flex justify-center py-16">

          <LoadingSpinner size={36} />

        </div>

      ) : total === 0 ? (

        <EmptyState

          icon="✅"

          title="Aucune validation en attente"

          description="Les propositions d'agents apparaîtront ici pour votre approbation."

        />

      ) : (

        <div className="px-4 lg:px-margin-desktop space-y-6 pt-4">

          {data.commandes?.length > 0 && (

            <section>

              <h3 className="label-caps text-on-surface-variant mb-3">

                Commandes stock ({data.commandes.length})

              </h3>

              <div className="space-y-3">

                {data.commandes.map((c) => (

                  <CommandeCard

                    key={c.id_commande}

                    commande={c}

                    onApprove={handleApprove}

                    onRefuse={setRefuseTarget}

                    busy={busyId === c.id_commande}

                  />

                ))}

              </div>

            </section>

          )}

          {data.declarations?.length > 0 && (

            <section>

              <h3 className="label-caps text-on-surface-variant mb-3">

                Déclarations épidémie ({data.declarations.length})

              </h3>

              <div className="space-y-3">

                {data.declarations.map((d) => (

                  <DeclarationCard

                    key={d.id_declaration}

                    declaration={d}

                    onActivate={handleActivate}

                    busy={busyId === d.id_declaration}

                  />

                ))}

              </div>

            </section>

          )}

        </div>

      )}



      <RefuseCommandeModal

        open={!!refuseTarget}

        commande={refuseTarget}

        onClose={() => setRefuseTarget(null)}

        onConfirm={handleRefuse}

      />

    </motion.div>

  )

}


