import type { QueryModel } from '@SMATCH-Digital-dev/vue-system-design'

export type DataTableServerEventHandler = (
    eventType: string,
    queryModel: QueryModel
) => void | Promise<void>

/**
 * Depuis @SMATCH-Digital-dev/vue-system-design 2.4.4, le DataTable émet exactement UN
 * `query-model-changed` par action (pagination, taille de page, tri, filtres, recherche).
 * Les événements spécifiques (pagination-changed, sort-changed, …) sont encore émis, en
 * doublon de celui-ci : les écouter aussi lançait 2 requêtes par action.
 */
const SERVER_SIDE_DATATABLE_EVENTS = ['query-model-changed'] as const

/**
 * Bindings Vue pour le DataTable server-side (@SMATCH-Digital-dev/vue-system-design).
 */
export function bindDataTableServerEvents(handler: DataTableServerEventHandler) {
    return Object.fromEntries(
        SERVER_SIDE_DATATABLE_EVENTS.map((event) => [
            event,
            (queryModel: QueryModel) => handler(event, queryModel),
        ]),
    )
}
