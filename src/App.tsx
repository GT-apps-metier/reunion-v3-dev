import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Toaster, toast } from 'sonner'
import { ErrorBoundary } from './composants/communs/ErrorBoundary'
import { SqueletteVue } from './composants/communs/SqueletteVue'
import { BarreNavigationMobile } from './composants/mise-en-page/BarreNavigationMobile'
import { EcranConnexionSSO } from './composants/mise-en-page/EcranConnexionSSO'
import { EnTeteSite } from './composants/mise-en-page/EnTeteSite'
import { ModalProfil } from './composants/mise-en-page/ModalProfil'
import { NavigationLaterale } from './composants/mise-en-page/NavigationLaterale'
import { PaletteCommandes } from './composants/mise-en-page/PaletteCommandes'
import { deconnecterPocketBase, restaurerSessionPocketBase } from './services/clientPocketBase'
import { obtenirPermissionsRole } from './services/permissionsRoles'
import {
  chargerDonneesSite,
  sabonnerTempsReel,
  type DonneesSiteReunions,
} from './services/serviceReunions'
import type { OngletNavigation, RoleUtilisateur, Site, UtilisateurSession } from './types/reunions'

const VueTableauDeBord = lazy(() =>
  import('./vues/VueTableauDeBord').then((m) => ({ default: m.VueTableauDeBord })),
)
const VueReunions = lazy(() =>
  import('./vues/VueReunions').then((m) => ({ default: m.VueReunions })),
)
const VueActions = lazy(() =>
  import('./vues/VueActions').then((m) => ({ default: m.VueActions })),
)
const VueNotes = lazy(() => import('./vues/VueNotes').then((m) => ({ default: m.VueNotes })))
const VueHumeur = lazy(() => import('./vues/VueHumeur').then((m) => ({ default: m.VueHumeur })))
const VueEquipe = lazy(() => import('./vues/VueEquipe').then((m) => ({ default: m.VueEquipe })))
const VueConges = lazy(() => import('./vues/VueConges').then((m) => ({ default: m.VueConges })))
const VuePlanning = lazy(() =>
  import('./vues/VuePlanning').then((m) => ({ default: m.VuePlanning })),
)
const VueConsommables = lazy(() =>
  import('./vues/VueConsommables').then((m) => ({ default: m.VueConsommables })),
)
const VueAdminSites = lazy(() =>
  import('./vues/VueAdminSites').then((m) => ({ default: m.VueAdminSites })),
)

const INSTANCE_SIEGE: Site = {
  id: 'siege-gt',
  nom: 'GT Logistics — Siège (Instance Groupe)',
  code: 'SIEGE',
  filiale: 'Groupe GT',
  ville: 'Siège',
  actif: true,
}

function chargerSitesInitiaux(): Site[] {
  try {
    const brut = localStorage.getItem('gt_reunions_v3_sites')
    if (brut) {
      const parsed = JSON.parse(brut) as Site[]
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch {
    // fallback siège
  }
  return [INSTANCE_SIEGE]
}

const DONNEES_INITIALES: DonneesSiteReunions = {
  collaborateurs: [],
  reunions: [],
  actions: [],
  notes: [],
  humeurs: [],
  conges: [],
  permanences: [],
  consommables: [],
  audits: [],
}

export default function App() {
  const [sites, setSites] = useState<Site[]>(chargerSitesInitiaux)
  const [session, setSession] = useState<UtilisateurSession | null>(() =>
    restaurerSessionPocketBase(INSTANCE_SIEGE.id),
  )
  const [siteActifId, setSiteActifId] = useState<string>(
    () => restaurerSessionPocketBase(INSTANCE_SIEGE.id)?.siteId || INSTANCE_SIEGE.id,
  )
  const [ongletActif, setOngletActif] = useState<OngletNavigation>('tableau_de_bord')
  const [menuMobileOuvert, setMenuMobileOuvert] = useState(false)
  const [paletteOuverte, setPaletteOuverte] = useState(false)
  const [modeSombre, setModeSombre] = useState<boolean>(() => {
    try {
      return localStorage.getItem('gt_reunions_theme') === 'dark'
    } catch {
      return false
    }
  })
  const [profilOuvert, setProfilOuvert] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', modeSombre)
    try {
      localStorage.setItem('gt_reunions_theme', modeSombre ? 'dark' : 'light')
    } catch {
      // ignore
    }
  }, [modeSombre])

  useEffect(() => {
    const gererCtrlK = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOuverte((v) => !v)
      }
    }
    window.addEventListener('keydown', gererCtrlK)
    return () => window.removeEventListener('keydown', gererCtrlK)
  }, [])
  const [estSuperAdminOrigine, setEstSuperAdminOrigine] = useState(
    () => restaurerSessionPocketBase(INSTANCE_SIEGE.id)?.role === 'Super Admin',
  )
  const [donnees, setDonnees] = useState<DonneesSiteReunions>(DONNEES_INITIALES)
  const [horsLigne, setHorsLigne] = useState<boolean>(() => !navigator.onLine)
  const alertesAfficheesRef = useRef<Set<string>>(new Set())

  const permissions = useMemo(
    () => (session ? obtenirPermissionsRole(session.role) : null),
    [session],
  )

  // Verrouillage strict : un utilisateur non multi-sites reste TOUJOURS cloisonné sur son propre siteId
  const siteEffectifId =
    session && permissions && !permissions.peutVoirToutesFiliales && session.siteId
      ? session.siteId
      : siteActifId

  const siteCourant = useMemo(
    () => sites.find((s) => s.id === siteEffectifId) ?? sites[0] ?? INSTANCE_SIEGE,
    [sites, siteEffectifId],
  )

  const ajouterSite = (nouveauSite: Site) => {
    setSites((prev) => {
      const maj = [...prev, nouveauSite]
      localStorage.setItem('gt_reunions_v3_sites', JSON.stringify(maj))
      return maj
    })
  }

  const rafraichirDonnees = useCallback(async () => {
    if (!session) return
    const res = await chargerDonneesSite(siteEffectifId)
    setDonnees(res)
  }, [session, siteEffectifId])

  useEffect(() => {
    const passerHorsLigne = () => setHorsLigne(true)
    const passerEnLigne = () => {
      setHorsLigne(false)
      void rafraichirDonnees()
    }
    window.addEventListener('offline', passerHorsLigne)
    window.addEventListener('online', passerEnLigne)
    return () => {
      window.removeEventListener('offline', passerHorsLigne)
      window.removeEventListener('online', passerEnLigne)
    }
  }, [rafraichirDonnees])

  useEffect(() => {
    if (!session) return
    let actif = true
    void chargerDonneesSite(siteEffectifId).then((res) => {
      if (actif) setDonnees(res)
    })
    return () => {
      actif = false
    }
  }, [session, siteEffectifId])

  useEffect(() => {
    if (!session) return
    return sabonnerTempsReel(siteEffectifId, () => {
      void rafraichirDonnees()
    })
  }, [session, siteEffectifId, rafraichirDonnees])

  useEffect(() => {
    if (!session || !permissions) return
    const cleAlerte = `${session.email}_${siteActifId}`
    if (alertesAfficheesRef.current.has(cleAlerte)) return
    if (donnees.actions.length === 0 && donnees.conges.length === 0) return

    const aujourdHui = new Date().toISOString().slice(0, 10)
    const actionsEnRetard = donnees.actions.filter(
      (a) =>
        Boolean(a.echeance) &&
        a.echeance! < aujourdHui &&
        a.statut !== 'completed' &&
        a.statut !== 'cancelled',
    ).length
    const congesAValider = permissions.peutValiderConges
      ? donnees.conges.filter((c) => c.statut === 'pending').length
      : 0

    if (actionsEnRetard === 0 && congesAValider === 0) return
    alertesAfficheesRef.current.add(cleAlerte)

    if (actionsEnRetard > 0) {
      toast.warning(`${actionsEnRetard} action(s) en retard à relancer`, {
        action: {
          label: 'Voir le plan',
          onClick: () => setOngletActif('actions'),
        },
        duration: 7000,
      })
    }
    if (congesAValider > 0) {
      toast.info(`${congesAValider} demande(s) de congés en attente de validation N+1`, {
        action: {
          label: 'Valider',
          onClick: () => setOngletActif('conges'),
        },
        duration: 7000,
      })
    }
  }, [session, permissions, siteActifId, donnees.actions, donnees.conges])

  const badges = useMemo<Partial<Record<OngletNavigation, number>>>(() => {
    const actionsOuvertes = donnees.actions.filter(
      (a) => a.statut === 'pending' || a.statut === 'in_progress',
    ).length
    const congesEnAttente = donnees.conges.filter((c) => c.statut === 'pending').length
    const consoEnAttente = donnees.consommables.filter((c) => c.statut === 'pending').length
    return {
      actions: actionsOuvertes,
      conges: congesEnAttente,
      consommables: consoEnAttente,
    }
  }, [donnees])

  const gererConnexion = (nouvelleSession: UtilisateurSession) => {
    setSession(nouvelleSession)
    setEstSuperAdminOrigine(nouvelleSession.role === 'Super Admin')
    setSiteActifId(nouvelleSession.siteId || INSTANCE_SIEGE.id)
    setOngletActif('tableau_de_bord')
  }

  const gererChangementRole = (nouveauRole: RoleUtilisateur) => {
    setSession((prev) => (prev ? { ...prev, role: nouveauRole } : prev))
    const perms = obtenirPermissionsRole(nouveauRole)
    if (!perms.ongletsAutorises.includes(ongletActif)) {
      setOngletActif('tableau_de_bord')
    }
  }

  const gererLiaisonCollaborateur = (collaborateurId: string | null) => {
    setSession((prev) => (prev ? { ...prev, collaborateurId } : prev))
  }

  const gererDeconnexion = () => {
    deconnecterPocketBase()
    setSession(null)
    setDonnees(DONNEES_INITIALES)
  }

  if (!session || !permissions) {
    return (
      <>
        <EcranConnexionSSO sites={sites} onConnexionReussie={gererConnexion} />
        <Toaster position="bottom-right" />
      </>
    )
  }

  return (
    <div className="flex min-h-screen bg-[#F2F4F7] text-[#223A66]">
      <NavigationLaterale
        ongletActif={ongletActif}
        ongletsAutorises={permissions.ongletsAutorises}
        ouvertMobile={menuMobileOuvert}
        onSelectionner={setOngletActif}
        onFermerMobile={() => setMenuMobileOuvert(false)}
        badges={badges}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <EnTeteSite
          session={session}
          sites={sites}
          siteActifId={siteActifId}
          peutChangerSite={permissions.peutVoirToutesFiliales}
          onChangerSite={setSiteActifId}
          onOuvrirProfil={() => setProfilOuvert(true)}
          onDeconnexion={gererDeconnexion}
          onToggleMenuMobile={() => setMenuMobileOuvert((v) => !v)}
          onOuvrirPalette={() => setPaletteOuverte(true)}
          modeSombre={modeSombre}
          onToggleModeSombre={() => setModeSombre((v) => !v)}
        />

        {horsLigne && (
          <div className="bg-[#B82F29] px-4 py-2 text-center text-xs font-semibold text-white">
            Connexion réseau perdue — reconnexion automatique dès le retour du Wi-Fi / 4G...
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 pb-20 lg:p-6 lg:pb-6">
          <ErrorBoundary>
          <Suspense fallback={<SqueletteVue />}>
            <div key={ongletActif} className="gt-vue-entree">
            {ongletActif === 'tableau_de_bord' && (
            <VueTableauDeBord
              session={session}
              site={siteCourant}
              donnees={donnees}
              onNaviguer={setOngletActif}
            />
          )}
          {ongletActif === 'reunions' && (
            <VueReunions
              session={session}
              siteId={siteActifId}
              reunions={donnees.reunions}
              collaborateurs={donnees.collaborateurs}
              notes={donnees.notes}
              conges={donnees.conges}
              peutAnimer={permissions.peutAnimerReunion}
              onRafraichir={rafraichirDonnees}
            />
          )}
          {ongletActif === 'actions' && (
            <VueActions
              siteId={siteActifId}
              actions={donnees.actions}
              collaborateurs={donnees.collaborateurs}
              peutEditer={permissions.peutAnimerReunion}
              onRafraichir={rafraichirDonnees}
            />
          )}
          {ongletActif === 'notes' && (
            <VueNotes
              session={session}
              siteId={siteActifId}
              notes={donnees.notes}
              collaborateurs={donnees.collaborateurs}
              onRafraichir={rafraichirDonnees}
            />
          )}
          {ongletActif === 'humeur' && (
            <VueHumeur
              session={session}
              siteId={siteActifId}
              humeurs={donnees.humeurs}
              onRafraichir={rafraichirDonnees}
            />
          )}
          {ongletActif === 'equipe' && (
            <VueEquipe
              siteId={siteActifId}
              collaborateurs={donnees.collaborateurs}
              peutEditer={permissions.peutAnimerReunion}
              onRafraichir={rafraichirDonnees}
            />
          )}
          {ongletActif === 'conges' && (
            <VueConges
              siteId={siteActifId}
              conges={donnees.conges}
              collaborateurs={donnees.collaborateurs}
              peutValider={permissions.peutValiderConges}
              monCollaborateurId={session.collaborateurId ?? null}
              onRafraichir={rafraichirDonnees}
            />
          )}
          {ongletActif === 'planning' && (
            <VuePlanning
              siteId={siteActifId}
              permanences={donnees.permanences}
              collaborateurs={donnees.collaborateurs}
              conges={donnees.conges}
              peutEditer={permissions.peutAnimerReunion}
              onRafraichir={rafraichirDonnees}
            />
          )}
          {ongletActif === 'consommables' && (
            <VueConsommables
              siteId={siteActifId}
              consommables={donnees.consommables}
              collaborateurs={donnees.collaborateurs}
              peutTraiter={permissions.peutAnimerReunion}
              onRafraichir={rafraichirDonnees}
            />
          )}
            {ongletActif === 'admin_sites' && (
              <VueAdminSites
                sites={sites}
                audits={donnees.audits}
                collaborateurs={donnees.collaborateurs}
                estSuperAdmin={estSuperAdminOrigine}
                onAjouterSite={ajouterSite}
              />
            )}
            </div>
          </Suspense>
          </ErrorBoundary>
        </main>
      </div>

      <BarreNavigationMobile
        ongletActif={ongletActif}
        ongletsAutorises={permissions.ongletsAutorises}
        badges={badges}
        onSelectionner={setOngletActif}
        onOuvrirMenu={() => setMenuMobileOuvert(true)}
      />

      <PaletteCommandes
        ouvert={paletteOuverte}
        onFermer={() => setPaletteOuverte(false)}
        ongletsAutorises={permissions.ongletsAutorises}
        donnees={donnees}
        onNaviguer={setOngletActif}
      />
      {profilOuvert && (
        <ModalProfil
          session={session}
          site={siteCourant}
          collaborateurs={donnees.collaborateurs}
          peutSimulerRole={estSuperAdminOrigine}
          onChangerRole={gererChangementRole}
          onLierCollaborateur={gererLiaisonCollaborateur}
          onFermer={() => setProfilOuvert(false)}
        />
      )}
      <Toaster position="bottom-right" />
    </div>
  )
}
