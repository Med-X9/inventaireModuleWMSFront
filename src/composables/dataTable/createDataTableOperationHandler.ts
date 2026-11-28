import type { QueryModel } from '@SMATCH-Digital-dev/vue-system-design'
import { isSameQueryModel, sanitizeQueryModel } from './sanitizeQueryModel'

export interface DataTableOperationHandlerOptions {
    fetch: (queryModel: QueryModel) => Promise<void>
    getLastQueryModel: () => QueryModel | null
    setLastQueryModel: (queryModel: QueryModel) => void
    onLoading?: (loading: boolean) => void
    canFetch?: () => boolean
    onError?: (error: unknown) => void | Promise<void>
    sanitize?: (queryModel: QueryModel) => QueryModel
}

/**
 * Factory pour le handler server-side unifié (pattern useInventoryManagement).
 *
 * - QueryModel identique au dernier chargé : ignoré.
 * - QueryModel identique à la requête en cours : ignoré (pas de 2e requête en parallèle).
 * - Nouveau QueryModel pendant une requête : mis en attente ; à la fin de la requête en cours,
 *   seul le plus récent est chargé (les intermédiaires sont abandonnés). Les réponses arrivent
 *   donc dans l'ordre et l'état final correspond toujours à la dernière action.
 */
export function createDataTableOperationHandler(options: DataTableOperationHandlerOptions) {
    const sanitize = options.sanitize ?? sanitizeQueryModel

    let inFlight: { queryModel: QueryModel; promise: Promise<void> } | null = null
    let pending: QueryModel | null = null

    const run = async (queryModel: QueryModel): Promise<void> => {
        options.onLoading?.(true)
        try {
            await options.fetch(queryModel)
            options.setLastQueryModel({ ...queryModel })
        } catch (error) {
            if (options.onError) {
                await options.onError(error)
            } else {
                throw error
            }
        } finally {
            options.onLoading?.(false)
        }
    }

    const start = (queryModel: QueryModel): Promise<void> => {
        const promise = (async () => {
            try {
                await run(queryModel)
            } finally {
                inFlight = null
                const next = pending
                pending = null
                if (next && !isSameQueryModel(options.getLastQueryModel(), next)) {
                    await start(next)
                }
            }
        })()
        inFlight = { queryModel, promise }
        return promise
    }

    return async (queryModel: QueryModel): Promise<void> => {
        if (!queryModel || typeof queryModel !== 'object') {
            return
        }

        if (options.canFetch && !options.canFetch()) {
            return
        }

        const finalQueryModel = sanitize(queryModel)

        if (inFlight) {
            if (!isSameQueryModel(inFlight.queryModel, finalQueryModel)) {
                pending = finalQueryModel
            }
            return inFlight.promise
        }

        if (isSameQueryModel(options.getLastQueryModel(), finalQueryModel)) {
            return
        }

        return start(finalQueryModel)
    }
}
