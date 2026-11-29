/**
 * Rôles web et droits associés (miroir de apps/users/web_access côté backend).
 *
 * - admin       : tout
 * - superviseur : suivi + actions terrain ; pas d'administration (création / modification /
 *                 clôture d'inventaire, imports)
 * - direction   : monitoring et KPIs par inventaire uniquement
 * - operateur   : application mobile seulement (aucune page web)
 *
 * Utilisateur sans rôle (jeton sans claim `roles`) : accès complet, comme avant.
 */

export const ROLE_ADMIN = 'admin'
export const ROLE_SUPERVISEUR = 'superviseur'
export const ROLE_DIRECTION = 'direction'
export const ROLE_OPERATEUR = 'operateur'

/** Du plus permissif au moins permissif */
const ROLE_PRIORITY = [ROLE_ADMIN, ROLE_SUPERVISEUR, ROLE_DIRECTION, ROLE_OPERATEUR]

/** Pages toujours accessibles (connexion, erreurs) */
const PUBLIC_ROUTES = new Set(['login', 'error-401', 'error-403', 'error-404', 'not-found'])

const DIRECTION_ROUTES = new Set([
    'home',
    'inventory-list',
    'inventory-detail',
    'inventory-monitoring',
    'inventory-monitoring-pivot',
    'inventory-kpi-dashboard',
    'inventory-level-kpi',
])

const SUPERVISEUR_DENIED_ROUTES = new Set([
    'inventory-create',
    'inventory-edit',
    'inventory-configure',
    'inventory-stock-import',
    'inventory-import-tracking',
])

/** Actions du tableau des magasins (détail inventaire), par libellé */
const DIRECTION_WAREHOUSE_ACTIONS = new Set(['Monitoring', 'KPIs'])
const SUPERVISEUR_DENIED_WAREHOUSE_ACTIONS = new Set([
    'Import planification', 'Import stock', 'Annuler', 'Terminer', 'Analyser', 'Clôturer',
])

/** Boutons (détail inventaire / magasin), par id */
const DIRECTION_BUTTONS = new Set(['kpi-dashboard', 'monitoring'])
const SUPERVISEUR_DENIED_BUTTONS = new Set([
    'stock-import', 'import-planning', 'cancel-launch', 'termine', 'edit', 'configure', 'cancel', 'terminate',
    'close', 'import-tracking',
])

/** Actions de la liste des inventaires, par libellé */
const DIRECTION_INVENTORY_LIST_ACTIONS = new Set(['Détail', 'KPI'])
const SUPERVISEUR_DENIED_INVENTORY_LIST_ACTIONS = new Set([
    'Configurer', 'Ajouter planification', 'Importer image de stock', 'Modifier', 'Supprimer',
])

/** Rôle qui détermine les droits, ou null si aucun rôle connu */
export function primaryRole(roles: string[]): string | null {
    const normalized = roles.map((r) => String(r).trim().toLowerCase())
    return ROLE_PRIORITY.find((role) => normalized.includes(role)) ?? null
}

/**
 * Administration de l'inventaire (création, configuration, lancement / clôture des magasins,
 * ressources) : admin, ou utilisateur sans rôle. Direction : consultation seulement.
 */
export function canAdminister(roles: string[]): boolean {
    const role = primaryRole(roles)
    return role === null || role === ROLE_ADMIN
}

export function canUseInventoryListAction(label: string, roles: string[]): boolean {
    switch (primaryRole(roles)) {
        case null:
        case ROLE_ADMIN:
            return true
        case ROLE_SUPERVISEUR:
            return !SUPERVISEUR_DENIED_INVENTORY_LIST_ACTIONS.has(label)
        case ROLE_DIRECTION:
            return DIRECTION_INVENTORY_LIST_ACTIONS.has(label)
        default:
            return false
    }
}

export function canAccessRoute(routeName: string | null | undefined, roles: string[]): boolean {
    const name = routeName ? String(routeName) : ''
    if (PUBLIC_ROUTES.has(name)) return true
    switch (primaryRole(roles)) {
        case null:
        case ROLE_ADMIN:
            return true
        case ROLE_SUPERVISEUR:
            return !SUPERVISEUR_DENIED_ROUTES.has(name)
        case ROLE_DIRECTION:
            return DIRECTION_ROUTES.has(name)
        default:
            return false // operateur : mobile seulement
    }
}

export function canUseWarehouseAction(label: string, roles: string[]): boolean {
    switch (primaryRole(roles)) {
        case null:
        case ROLE_ADMIN:
            return true
        case ROLE_SUPERVISEUR:
            return !SUPERVISEUR_DENIED_WAREHOUSE_ACTIONS.has(label)
        case ROLE_DIRECTION:
            return DIRECTION_WAREHOUSE_ACTIONS.has(label)
        default:
            return false
    }
}

export function canUseButton(id: string, roles: string[]): boolean {
    switch (primaryRole(roles)) {
        case null:
        case ROLE_ADMIN:
            return true
        case ROLE_SUPERVISEUR:
            return !SUPERVISEUR_DENIED_BUTTONS.has(id)
        case ROLE_DIRECTION:
            return DIRECTION_BUTTONS.has(id)
        default:
            return false
    }
}
