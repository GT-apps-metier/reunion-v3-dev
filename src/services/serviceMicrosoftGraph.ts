import type { UtilisateurEntra365 } from './serviceMicrosoft365'

/**
 * Connecteur Microsoft Graph (Entra ID) — GT Logistics.
 * Récupère l'annuaire des utilisateurs 365 et leur hiérarchie (manager)
 * pour alimenter `reconcilierAnnuaire365`.
 */

interface GraphUserRaw {
  id: string
  displayName?: string
  mail?: string
  userPrincipalName?: string
  jobTitle?: string
  manager?: {
    mail?: string
    userPrincipalName?: string
  }
}

export async function chargerAnnuaireMicrosoftGraph(
  accessToken: string,
): Promise<UtilisateurEntra365[]> {
  const url =
    'https://graph.microsoft.com/v1.0/users?$select=id,displayName,mail,userPrincipalName,jobTitle&$expand=manager($select=mail,userPrincipalName)&$top=200'

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  })

  if (!res.ok) {
    throw new Error(`Microsoft Graph indisponible (${res.status})`)
  }

  const json = (await res.json()) as { value?: GraphUserRaw[] }
  const users = json.value ?? []

  return users
    .filter((u) => Boolean(u.mail || u.userPrincipalName))
    .map((u) => ({
      objectId: u.id,
      displayName: u.displayName || u.mail || u.userPrincipalName || 'Collaborateur GT',
      mail: (u.mail || u.userPrincipalName || '').trim(),
      jobTitle: u.jobTitle || undefined,
      managerEmail: u.manager?.mail || u.manager?.userPrincipalName || null,
      chefEquipeEmail: null,
    }))
}
