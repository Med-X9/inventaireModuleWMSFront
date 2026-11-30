import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/services/InventoryService', () => ({
    InventoryService: {
        startInventoryJobsPdfAsync: vi.fn(),
        startWarehouseFinishedAssignmentsPdfAsync: vi.fn(),
        getPdfTaskStatus: vi.fn(),
        fetchPdfFromDownloadUrl: vi.fn(),
    },
}))
vi.mock('@/services/loggerService', () => ({
    logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}))

import { InventoryService } from '@/services/InventoryService'
import { isTransientPollError, useInventoryJobsPdfAsyncRunner } from '@/composables/useInventoryJobsPdfAsyncRunner'

const svc = InventoryService as unknown as Record<string, ReturnType<typeof vi.fn>>
const networkError = Object.assign(new Error('Network Error'), {})

describe('isTransientPollError', () => {
    it('réseau, 5xx, 429 : temporaire ; 404 / 401 : définitif', () => {
        expect(isTransientPollError(networkError)).toBe(true)
        expect(isTransientPollError({ response: { status: 502 } })).toBe(true)
        expect(isTransientPollError({ response: { status: 429 } })).toBe(true)
        expect(isTransientPollError({ response: { status: 404 } })).toBe(false)
        expect(isTransientPollError({ response: { status: 401 } })).toBe(false)
    })
})

describe('useInventoryJobsPdfAsyncRunner', () => {
    afterEach(() => {
        vi.useRealTimers()
        vi.clearAllMocks()
    })

    const runWithTimers = async (runner: ReturnType<typeof useInventoryJobsPdfAsyncRunner>) => {
        vi.useFakeTimers()
        const promise = runner.run({ mode: 'inventory', inventoryId: 1 })
        await vi.runAllTimersAsync()
        return promise
    }

    it('erreur réseau temporaire pendant le suivi : nouvel essai puis téléchargement', async () => {
        svc.startInventoryJobsPdfAsync.mockResolvedValue({ task_id: 't1', status: 'PENDING' })
        svc.getPdfTaskStatus
            .mockRejectedValueOnce(networkError)
            .mockResolvedValueOnce({ status: 'RUNNING' })
            .mockResolvedValueOnce({ status: 'SUCCESS', download_url: '/media/a.pdf' })
        const blob = new Blob(['%PDF'])
        svc.fetchPdfFromDownloadUrl.mockResolvedValue({ blob, filename: 'a.pdf' })

        const runner = useInventoryJobsPdfAsyncRunner()
        const result = await runWithTimers(runner)

        expect(result?.filename).toBe('a.pdf')
        expect(runner.phase.value).toBe('done')
        expect(svc.getPdfTaskStatus).toHaveBeenCalledTimes(3)
    })

    it('trop d’erreurs consécutives : abandon avec message', async () => {
        svc.startInventoryJobsPdfAsync.mockResolvedValue({ task_id: 't1', status: 'PENDING' })
        svc.getPdfTaskStatus.mockRejectedValue(networkError)

        const runner = useInventoryJobsPdfAsyncRunner()
        const result = await runWithTimers(runner)

        expect(result).toBeNull()
        expect(runner.phase.value).toBe('error')
        expect(svc.getPdfTaskStatus).toHaveBeenCalledTimes(4) // 1 + 3 nouveaux essais
    })

    it('tâche passée en ERROR par le backend : message serveur affiché', async () => {
        svc.startInventoryJobsPdfAsync.mockResolvedValue({ task_id: 't1', status: 'RUNNING' })
        svc.getPdfTaskStatus.mockResolvedValue({ status: 'ERROR', error_message: 'interrompue' })

        const runner = useInventoryJobsPdfAsyncRunner()
        await runWithTimers(runner)

        expect(runner.errorMessage.value).toBe('interrompue')
    })
})
