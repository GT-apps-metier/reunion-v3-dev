import { useCallback, useEffect, useMemo, useState } from 'react'
import { Toaster } from 'sonner'
import { EcranConnexionSSO } from './composants/mise-en-page/EcranConnexionSSO'
import { EnTeteSite } from './composants/mise-en-page/EnTeteSite'
import { ModalProfil } from './composants/mise-en-page/ModalProfil'
import { NavigationLaterale } from './composants/mise-en-page/NavigationLaterale'
import { deconnecterPocketBase, restaurerSessionPocketBase } from './services/clientPocketBase'
import { obtenirPermissionsRole } from './services/permissionsRoles'
import { chargerDonneesSite, type DonneesSiteReunions } from './services/serviceReunions'
import type { OngletNavigation, RoleUtilisateur, Site, UtilisateurSession } from './types/reunions'
import { VueActions } from './vues/VueActions'
import { VueAdminSites } from './vues/VueAdminSites'
import { VueConges } from './vues/VueConges'
import { VueConsommables } from './vues/VueConsommables'
import { VueEquipe } from './vues/VueEquipe'
import { VueHumeur } from './vues/VueHumeur'
import { VueNotes } from './vues/VueNotes'
import { VuePlanning } from './vues/VuePlanning'
import { VueReunions } from './vues/VueReunions'
import { VueTableauDeBord } from './vues/VueTableauDeBord'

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
  const [siteActifId, setSiteActifId] = useState<string>(INSTANCE_SIEGE.id)
  const [ongletActif, setOngletActif] = useState<OngletNavigation>('tableau_de_bord')
  const [menuMobileOuvert, setMenuMobileOuvert] = useState(false)
  const [profilOuvert, setProfilOuvert] = useState(false)
  const [estSuperAdminOrigine, setEstSuperAdminOrigine] = useState(
    () => restaurerSessionPocketBase(INSTANCE_SIEGE.id)?.role === 'Super Admin',
  )
  const [donnees, setDonnees] = useState<DonneesSiteReunions>(DONNEES_INITIALES)

  const permissions = useMemo(
    () => (session ? obtenirPermissionsRole(session.role) : null),
    [session],
  )

  const siteCourant = useMemo(
    () => sites.find((s) => s.id === siteActifId) ?? sites[0] ?? INSTANCE_SIEGE,
    [sites, siteActifId],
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
    const res = await chargerDonneesSite(siteActifId)
    setDonnees(res)
  }, [session, siteActifId])

  useEffect(() => {
    void rafraichirDonnees()
  }, [rafraichirDonnees])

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
        />

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:p-6">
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
            <VueAdminSites sites={sites} audits={donnees.audits} onAjouterSite={ajouterSite} />
          )}
        </main>
      </div>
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
