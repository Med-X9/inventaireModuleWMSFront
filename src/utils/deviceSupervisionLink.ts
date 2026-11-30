/**
 * Lien vers la page « Supervision des PDA » depuis Résultats, Suivi des équipes, Suivi des jobs.
 * `from` = page d'origine : la supervision affiche un bouton de retour vers elle.
 */
import type { RouteLocationRaw } from 'vue-router'

export const DEVICE_STATUS_ROUTE = 'device-status'

export function deviceSupervisionLink(from?: string | null): RouteLocationRaw {
    return from ? { name: DEVICE_STATUS_ROUTE, query: { from } } : { name: DEVICE_STATUS_ROUTE }
}

/** Chemin de retour sûr (interne à l'application uniquement) */
export function safeReturnPath(from: unknown): string | null {
    if (typeof from !== 'string') return null
    if (!from.startsWith('/') || from.startsWith('//')) return null
    return from
}

/** Bouton visible seulement si le rôle peut ouvrir la supervision (admin, superviseur) */
export function canOpenDeviceSupervision(
    canAccessRoute: (name: string, roles: string[]) => boolean,
    roles: string[]
): boolean {
    return canAccessRoute(DEVICE_STATUS_ROUTE, roles)
}
