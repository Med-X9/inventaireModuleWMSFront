import { describe, expect, it } from 'vitest'
import { launchedPdfExport } from '@/utils/countingLaunchPdf'

describe('launchedPdfExport', () => {
    it('comptage N + jobs lancés (dédoublonnés)', () => {
        expect(launchedPdfExport(3, [12, 15, 12])).toEqual({ countingOrder: 3, jobIds: [12, 15] })
    })

    it('rien à exporter sans comptage ou sans job', () => {
        expect(launchedPdfExport(null, [1])).toBeNull()
        expect(launchedPdfExport(3, [])).toBeNull()
        expect(launchedPdfExport(0, [1])).toBeNull()
    })
})
