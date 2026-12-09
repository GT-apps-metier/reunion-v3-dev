import type { Collaborateur } from '../types/reunions'

export interface ActionExtraite {
  description: string
  responsableId: string | null
  responsableNom: string | null
}

export interface SyntheseReunion {
  reussites: string[]
  blocages: string[]
  sse: string[]
  ameliorations: string[]
  pointsSensibles: string[]
  pointsRelationnels: string[]
  actions: ActionExtraite[]
}

const MOTS_SSE = /(sécurité|securite|sse|epi|casque|gant|chaussure|accident|presqu|chariot|vgp|incendie|extincteur|quai|risque|chute|circulation|hygiène|propreté)/i
const MOTS_ACTION = /(à faire|a faire|il faut|doit |devra |va |action|vérifier|verifier|commander|contacter|planifier|mettre en place|corriger|réparer|reparer|relancer|envoyer)/i
const MOTS_REUSSITE = /(réussite|reussite|bravo|super|bien joué|félicitation|objectif atteint|zéro défaut|record|positif|top|nickel|gagné|merci|bien passé)/i
const MOTS_BLOCAGE = /(blocage|bloqué|problème|probleme|panne|retard|manque|cassé|erreur|incident|galère|difficile|ko|impossible|bloquant)/i
const MOTS_AMELIORATION = /(améliorer|ameliorer|amélioration|amelioration|idée|idee|optimiser|gagner du temps|simplifier|proposition|kaizen|mieux faire|automatiser)/i
const MOTS_SENSIBLE = /(sensible|urgent|critique|client mécontent|audit|litige|direction|confidentiel|alerte|prioritaire)/i
const MOTS_RELATIONNEL = /(équipe|equipe|ambiance|communication|conflit|accueil|nouveau|intégration|formation|entraide|binôme|relation)/i

/**
 * Analyse une transcription ou des notes brutes (mode écoute Granola)
 * et structure automatiquement la réunion sur les 6 thématiques GT + Actions + Intervenants.
 */
export function structurerNotesReunion(
  texteBrut: string,
  collaborateurs: Collaborateur[],
): SyntheseReunion {
  const resultat: SyntheseReunion = {
    reussites: [],
    blocages: [],
    sse: [],
    ameliorations: [],
    pointsSensibles: [],
    pointsRelationnels: [],
    actions: [],
  }

  const segments = texteBrut
    .split(/[\n.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6)

  for (const phrase of segments) {
    // Détection d'un collaborateur cité dans la phrase
    const collabTrouve = collaborateurs.find((c) => {
      const prenom = c.nom.split(/\s+/)[0]?.toLowerCase()
      const nomComplet = c.nom.toLowerCase()
      const p = phrase.toLowerCase()
      return p.includes(nomComplet) || (prenom && prenom.length >= 3 && p.includes(prenom))
    })

    if (MOTS_ACTION.test(phrase)) {
      resultat.actions.push({
        description: phrase,
        responsableId: collabTrouve?.id ?? null,
        responsableNom: collabTrouve?.nom ?? null,
      })
    }

    if (MOTS_SSE.test(phrase)) {
      resultat.sse.push(phrase)
    } else if (MOTS_BLOCAGE.test(phrase)) {
      resultat.blocages.push(phrase)
    } else if (MOTS_AMELIORATION.test(phrase)) {
      resultat.ameliorations.push(phrase)
    } else if (MOTS_REUSSITE.test(phrase)) {
      resultat.reussites.push(phrase)
    } else if (MOTS_SENSIBLE.test(phrase)) {
      resultat.pointsSensibles.push(phrase)
    } else if (MOTS_RELATIONNEL.test(phrase)) {
      resultat.pointsRelationnels.push(phrase)
    }
  }

  return resultat
}
