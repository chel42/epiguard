import { useCallback, useEffect, useState } from 'react'

import { Link } from 'react-router-dom'

import { motion } from 'framer-motion'

import { RefreshCw, Scan, ClipboardCheck } from 'lucide-react'

import { getStocks, getStocksCritiques, commanderStock } from '../services/api'

import { useEpiGuard } from '../context/EpiGuardContext'
import { useOutbreak } from '../context/OutbreakContext'

import StockCard from '../components/stocks/StockCard'

import StockFilter from '../components/stocks/StockFilter'

import ProposerCommandeModal from '../components/stocks/ProposerCommandeModal'

import LoadingSpinner from '../components/shared/LoadingSpinner'

import EmptyState from '../components/shared/EmptyState'



export default function Stocks() {

  const { showToast, refreshFeed, refreshValidations, validationsCount } = useEpiGuard()
  const { outbreakId } = useOutbreak()

  const [stocks, setStocks] = useState([])

  const [loading, setLoading] = useState(true)

  const [analyzing, setAnalyzing] = useState(false)

  const [filter, setFilter] = useState(null)

  const [summary, setSummary] = useState(null)

  const [orderingId, setOrderingId] = useState(null)

  const [modal, setModal] = useState({ open: false, stock: null, type: 'urgence' })



  const load = useCallback(async () => {

    setLoading(true)

    try {

      const data = await getStocksCritiques(outbreakId)

      setStocks(data.stocks_critiques || [])

    } catch (e) {

      console.error(e)

    } finally {

      setLoading(false)

    }

  }, [outbreakId])



  const analyze = async () => {

    setAnalyzing(true)

    try {

      const result = await getStocks()

      setSummary(result)

      await load()

      refreshValidations?.()

      if (result.propositions_commande > 0) {

        showToast(

          `${result.propositions_commande} proposition(s) envoyée(s) — voir Validations`,

        )

      }

    } catch (e) {

      console.error(e)

    } finally {

      setAnalyzing(false)

    }

  }



  const openProposeModal = (stock, type) => {

    setModal({ open: true, stock, type })

  }



  const handleProposeSubmit = async ({ stock, type, quantite, email_destinataire, notes }) => {

    setOrderingId(stock.id_stock)

    try {

      const result = await commanderStock(stock.id_stock, type, quantite, {

        email_destinataire,

        notes,

      })

      const notif = result?.notification
      if (notif?.statut === 'envoye') {
        showToast(`Email envoyé à ${email_destinataire} — validation requise`)
      } else if (notif?.statut === 'echec') {
        showToast(`Proposition créée mais email non envoyé : ${notif.erreur_envoi || 'erreur SMTP'}`)
      } else {
        showToast(
          `Proposition enregistrée — configurez SMTP dans .env (${email_destinataire})`,
        )
      }

      refreshFeed?.()

      refreshValidations?.()

      await load()

      return result

    } catch (e) {

      console.error(e)

      showToast('Échec de la proposition — réessayez')

      throw e

    } finally {

      setOrderingId(null)

    }

  }



  useEffect(() => {

    load()

  }, [load, outbreakId])



  const filtered = filter

    ? stocks.filter((s) => (s.categorie || '').toUpperCase() === filter)

    : stocks



  return (

    <motion.div

      initial={{ opacity: 0 }}

      animate={{ opacity: 1 }}

      className="pb-4 max-w-5xl lg:mx-auto w-full"

    >

      <div className="px-4 lg:px-margin-desktop py-4 flex items-center justify-between gap-2 border-b border-outline-variant">

        <div>

          <h2 className="font-display text-headline-lg-mobile text-primary">Stocks médicaux</h2>

          <p className="label-caps text-on-surface-variant mt-1">Inventaire tactique</p>

        </div>

        <div className="flex gap-2">

          <button

            type="button"

            onClick={load}

            className="btn-ghost !w-12 !px-0 flex items-center justify-center"

            aria-label="Actualiser"

          >

            <RefreshCw size={20} />

          </button>

          <button

            type="button"

            onClick={analyze}

            disabled={analyzing}

            className="btn-primary flex items-center gap-2 !px-4 disabled:opacity-60"

          >

            <Scan size={18} />

            {analyzing ? 'Analyse...' : 'Analyser'}

          </button>

        </div>

      </div>



      {validationsCount > 0 && (

        <Link

          to="/validations"

          className="mx-4 lg:mx-margin-desktop mt-4 flex items-center gap-2 panel-card-low p-3 text-sm text-primary hover:border-primary/50 transition-colors"

        >

          <ClipboardCheck size={18} />

          <span>

            {validationsCount} validation{validationsCount > 1 ? 's' : ''} en attente

            {' — '}

            <span className="underline">Voir la file</span>

          </span>

        </Link>

      )}



      {summary?.message_resume && (

        <p className="mx-4 lg:mx-margin-desktop mt-4 text-sm panel-card-low text-primary p-3 data-mono">

          {summary.message_resume}

        </p>

      )}



      <StockFilter active={filter} onChange={setFilter} />



      {loading ? (

        <div className="flex justify-center py-16">

          <LoadingSpinner size={36} />

        </div>

      ) : filtered.length === 0 ? (

        <EmptyState

          icon="✅"

          title="Aucun stock en alerte"

          description="Tous les stocks sont dans les seuils acceptables."

        />

      ) : (

        <div className="px-4 lg:px-margin-desktop grid gap-3 md:grid-cols-2 pt-2">

          {filtered.map((s) => (

            <StockCard

              key={s.id_stock}

              stock={s}

              onPropose={openProposeModal}

              orderingId={orderingId}

            />

          ))}

        </div>

      )}



      <ProposerCommandeModal

        open={modal.open}

        stock={modal.stock}

        type={modal.type}

        onClose={() => setModal((m) => ({ ...m, open: false }))}

        onSubmit={handleProposeSubmit}

      />

    </motion.div>

  )

}


