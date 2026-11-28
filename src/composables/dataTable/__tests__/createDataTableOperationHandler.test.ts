import { describe, it, expect, vi } from 'vitest'
import { createDataTableOperationHandler } from '../createDataTableOperationHandler'
import type { QueryModel } from '@SMATCH-Digital-dev/vue-system-design'

const baseQm = (): QueryModel => ({
    page: 1,
    pageSize: 50,
    sort: [],
    filters: {},
    search: '',
    customParams: {},
})

describe('createDataTableOperationHandler', () => {
    it('ignore un queryModel invalide', async () => {
        const fetch = vi.fn()
        const handler = createDataTableOperationHandler({
            fetch,
            getLastQueryModel: () => null,
            setLastQueryModel: vi.fn(),
        })
        await handler(null as any)
        expect(fetch).not.toHaveBeenCalled()
    })

    it('appelle fetch et met à jour le cache', async () => {
        const fetch = vi.fn().mockResolvedValue(undefined)
        const setLast = vi.fn()
        let last: QueryModel | null = null

        const handler = createDataTableOperationHandler({
            fetch,
            getLastQueryModel: () => last,
            setLastQueryModel: (qm) => {
                last = qm
                setLast(qm)
            },
        })

        const qm = baseQm()
        await handler(qm)

        expect(fetch).toHaveBeenCalledTimes(1)
        expect(setLast).toHaveBeenCalledWith(expect.objectContaining({ page: 1 }))
    })

    it('déduplique les QueryModel identiques', async () => {
        const fetch = vi.fn().mockResolvedValue(undefined)
        let last: QueryModel | null = null

        const handler = createDataTableOperationHandler({
            fetch,
            getLastQueryModel: () => last,
            setLastQueryModel: (qm) => {
                last = qm
            },
        })

        const qm = baseQm()
        await handler(qm)
        await handler({ ...qm })

        expect(fetch).toHaveBeenCalledTimes(1)
    })

    it('deux événements identiques pendant une requête : une seule requête', async () => {
        let resolveFetch: () => void = () => {}
        const fetch = vi.fn(() => new Promise<void>((resolve) => { resolveFetch = resolve }))
        let last: QueryModel | null = null
        const handler = createDataTableOperationHandler({
            fetch,
            getLastQueryModel: () => last,
            setLastQueryModel: (qm) => { last = qm },
        })

        // ex. deux événements du DataTable pour la même action
        const first = handler({ ...baseQm(), pageSize: 100 })
        const second = handler({ ...baseQm(), pageSize: 100 })
        resolveFetch()
        await Promise.all([first, second])

        expect(fetch).toHaveBeenCalledTimes(1)
    })

    it('actions successives pendant une requête : seule la plus récente est chargée ensuite', async () => {
        const resolvers: Array<() => void> = []
        const fetch = vi.fn(() => new Promise<void>((resolve) => { resolvers.push(resolve) }))
        let last: QueryModel | null = null
        const handler = createDataTableOperationHandler({
            fetch,
            getLastQueryModel: () => last,
            setLastQueryModel: (qm) => { last = qm },
        })

        const p1 = handler({ ...baseQm(), page: 1 })
        const p2 = handler({ ...baseQm(), page: 2 })
        const p3 = handler({ ...baseQm(), page: 3 })
        resolvers[0]()
        await new Promise((r) => setTimeout(r, 0))
        resolvers[1]()
        await Promise.all([p1, p2, p3])

        expect(fetch).toHaveBeenCalledTimes(2)
        expect((fetch.mock.calls[1] as any)[0].page).toBe(3)
        expect((last as QueryModel | null)?.page).toBe(3)
    })

    it('respecte canFetch', async () => {
        const fetch = vi.fn()
        const handler = createDataTableOperationHandler({
            fetch,
            getLastQueryModel: () => null,
            setLastQueryModel: vi.fn(),
            canFetch: () => false,
        })
        await handler(baseQm())
        expect(fetch).not.toHaveBeenCalled()
    })

    it('gère onLoading et onError', async () => {
        const onLoading = vi.fn()
        const onError = vi.fn()
        const fetch = vi.fn().mockRejectedValue(new Error('fail'))

        const handler = createDataTableOperationHandler({
            fetch,
            getLastQueryModel: () => null,
            setLastQueryModel: vi.fn(),
            onLoading,
            onError,
        })

        await handler(baseQm())
        expect(onLoading).toHaveBeenCalledWith(true)
        expect(onLoading).toHaveBeenCalledWith(false)
        expect(onError).toHaveBeenCalled()
    })
})
