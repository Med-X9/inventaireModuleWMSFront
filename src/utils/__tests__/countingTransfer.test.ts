import { describe, expect, it } from 'vitest'
import type { PdfExportRow } from '@/composables/usePdfExportJobs'
import { countingLabel, paginate, transferCountingOptions, transferRowsFor } from '@/utils/countingTransfer'

const S = ['PRET', 'TRANSFERT']

const row = (id: number, byOrder: Record<number, [string, string]>): PdfExportRow => ({
    jobId: id,
    jobReference: `JOB-${String(id).padStart(4, '0')}`,
    jobStatus: 'TRANSFERT',
    byOrder: Object.fromEntries(Object.entries(byOrder).map(([o, [status, team]]) => [o, { status, team }])),
})

const rows = [
    row(1, { 1: ['TERMINE', 'eq1'], 2: ['TERMINE', 'eq2'], 3: ['TRANSFERT', 'eq3'] }),
    row(2, { 1: ['TRANSFERT', 'eq1'], 2: ['PRET', 'eq2'] }),
    row(3, { 1: ['TRANSFERT', 'alpha'], 2: ['ENTAME', 'eq2'] }),
]

describe('countingTransfer', () => {
    it('libellés', () => {
        expect(countingLabel(1)).toBe('1er comptage')
        expect(countingLabel(4)).toBe('4e comptage')
    })

    it('options : comptages avec au moins un job à transférer, avec le nombre', () => {
        expect(transferCountingOptions(rows, S)).toEqual([
            { order: 1, label: '1er comptage', count: 2 },
            { order: 2, label: '2e comptage', count: 1 },
            { order: 3, label: '3e comptage', count: 1 },
        ])
    })

    it('un seul tableau : jobs du comptage choisi + recherche', () => {
        expect(transferRowsFor(rows, 1, S).map((r) => r.jobId)).toEqual([2, 3])
        expect(transferRowsFor(rows, 3, S).map((r) => r.jobId)).toEqual([1])
        expect(transferRowsFor(rows, 1, S, 'alpha').map((r) => r.jobId)).toEqual([3])
        expect(transferRowsFor(rows, 1, S, 'job-0002').map((r) => r.jobId)).toEqual([2])
        expect(transferRowsFor(rows, null, S)).toEqual([])
    })

    it('pagination bornée', () => {
        const items = Array.from({ length: 620 }, (_, i) => i)
        expect(paginate(items, 1, 50).items).toHaveLength(50)
        expect(paginate(items, 13, 50)).toMatchObject({ page: 13, pages: 13 })
        expect(paginate(items, 13, 50).items).toHaveLength(20)
        expect(paginate(items, 99, 50).page).toBe(13)
        expect(paginate([], 1, 50)).toMatchObject({ page: 1, pages: 1 })
    })
})
