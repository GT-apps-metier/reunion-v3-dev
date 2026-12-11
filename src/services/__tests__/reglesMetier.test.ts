import { describe, expect, it } from 'vitest'
import { obtenirPermissionsRole } from '../permissionsRoles'
import {
  BANDES_DEFAUT,
  CONFIG_SITE_DEFAUT,
  estimerJoursModulationAnnuels,
} from '../serviceConfigSite'

describe('Matrice RBAC GT Logistics', () => {
  it('donne tous les droits au Super Admin', () => {
    const perms = obtenirPermissionsRole('Super Admin')
    expect(perms.peutVoirToutesFiliales).toBe(true)
    expect(perms.peutValiderConges).toBe(true)
    expect(perms.peutAnimerReunion).toBe(true)
    expect(perms.ongletsAutorises).toContain('admin_sites')
  })

  it('restreint Opérateur / Conducteur aux vues terrain sans validation', () => {
    const perms = obtenirPermissionsRole('Opérateur / Conducteur')
    expect(perms.peutValiderConges).toBe(false)
    expect(perms.peutAnimerReunion).toBe(false)
    expect(perms.peutVoirToutesFiliales).toBe(false)
    expect(perms.ongletsAutorises).not.toContain('admin_sites')
  })

  it('autorise le Manager de site à valider les congés et animer les réunions', () => {
    const perms = obtenirPermissionsRole('Manager de site')
    expect(perms.peutValiderConges).toBe(true)
    expect(perms.peutAnimerReunion).toBe(true)
    expect(perms.peutVoirToutesFiliales).toBe(false)
  })
})

describe('Configuration Horaires & Modulation par site', () => {
  it('estime correctement les jours annuels pour +20 min/jour (~10.4 j/an)', () => {
    expect(estimerJoursModulationAnnuels(20)).toBeCloseTo(10.4, 1)
    expect(estimerJoursModulationAnnuels(0)).toBe(0)
    expect(estimerJoursModulationAnnuels(-5)).toBe(0)
  })

  it('fournit une configuration par défaut cohérente (seuil 20%, 5 shifts)', () => {
    expect(CONFIG_SITE_DEFAUT.seuilAbsencePct).toBe(20)
    expect(BANDES_DEFAUT.length).toBeGreaterThanOrEqual(5)
    expect(CONFIG_SITE_DEFAUT.modulation.actif).toBe(true)
    expect(CONFIG_SITE_DEFAUT.modulation.joursAnnuels).toBe(10)
  })
})
