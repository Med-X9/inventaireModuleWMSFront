import { describe, it, expect } from 'vitest'
import { canAccessRoute, canAdminister, canUseButton, canUseInventoryListAction, canUseWarehouseAction, primaryRole } from '../roles'

describe('primaryRole', () => {
    it('le plus permissif l’emporte, insensible à la casse', () => {
        expect(primaryRole(['Direction', 'superviseur'])).toBe('superviseur')
        expect(primaryRole(['inconnu'])).toBeNull()
        expect(primaryRole([])).toBeNull()
    })
})

describe('canAccessRoute', () => {
    it('sans rôle et admin : tout', () => {
        expect(canAccessRoute('inventory-create', [])).toBe(true)
        expect(canAccessRoute('inventory-create', ['admin'])).toBe(true)
    })

    it('direction : monitoring et KPIs (et navigation)', () => {
        const r = ['direction']
        for (const name of ['inventory-list', 'inventory-detail', 'inventory-monitoring', 'inventory-kpi-dashboard', 'inventory-level-kpi']) {
            expect(canAccessRoute(name, r), name).toBe(true)
        }
        for (const name of ['inventory-results', 'inventory-affecter', 'inventory-create', 'device-status']) {
            expect(canAccessRoute(name, r), name).toBe(false)
        }
    })

    it('superviseur : tout sauf administration', () => {
        const r = ['superviseur']
        expect(canAccessRoute('inventory-affecter', r)).toBe(true)
        expect(canAccessRoute('inventory-results', r)).toBe(true)
        expect(canAccessRoute('device-status', r)).toBe(true)
        expect(canAccessRoute('inventory-create', r)).toBe(false)
        expect(canAccessRoute('inventory-stock-import', r)).toBe(false)
    })

    it('operateur : aucune page web, sauf erreurs / connexion', () => {
        expect(canAccessRoute('inventory-list', ['operateur'])).toBe(false)
        expect(canAccessRoute('error-403', ['operateur'])).toBe(true)
    })
})

describe('actions et boutons du détail inventaire', () => {
    it('direction : Monitoring et KPIs seulement', () => {
        expect(canUseWarehouseAction('Monitoring', ['direction'])).toBe(true)
        expect(canUseWarehouseAction('KPIs', ['direction'])).toBe(true)
        expect(canUseWarehouseAction('Résultats', ['direction'])).toBe(false)
        expect(canUseButton('kpi-dashboard', ['direction'])).toBe(true)
        expect(canUseButton('results', ['direction'])).toBe(false)
    })

    it('superviseur : pas d’import ni de clôture', () => {
        expect(canUseWarehouseAction('Affectation', ['superviseur'])).toBe(true)
        expect(canUseWarehouseAction('Import stock', ['superviseur'])).toBe(false)
        expect(canUseWarehouseAction('Clôturer', ['superviseur'])).toBe(false)
        expect(canUseButton('close', ['superviseur'])).toBe(false)
        expect(canUseButton('tracking', ['superviseur'])).toBe(true)
    })
})

describe('direction : consultation seulement', () => {
    it('liste des inventaires : Détail et KPI seulement', () => {
        for (const label of ['Détail', 'KPI']) expect(canUseInventoryListAction(label, ['direction']), label).toBe(true)
        for (const label of ['Configurer', 'Planifier', 'Ajouter planification', 'Importer image de stock', 'Modifier', 'Supprimer']) {
            expect(canUseInventoryListAction(label, ['direction']), label).toBe(false)
        }
    })

    it('superviseur : planifier oui, administrer non', () => {
        expect(canUseInventoryListAction('Planifier', ['superviseur'])).toBe(true)
        expect(canUseInventoryListAction('Supprimer', ['superviseur'])).toBe(false)
    })

    it('création / lancement / ressources : admin ou sans rôle', () => {
        expect(canAdminister([])).toBe(true)
        expect(canAdminister(['admin'])).toBe(true)
        expect(canAdminister(['superviseur'])).toBe(false)
        expect(canAdminister(['direction'])).toBe(false)
    })
})
