import { describe, expect, it } from 'vitest'
import type { PdfExportRow } from '@/composables/usePdfExportJobs'
import {
    NOT_FINISHED_STATUSES,
    countingLabel,
    countingOptions,
    isExportable,
    selectedJobIds,
    statusBreakdown,
    tableRowsFor,
} from '@/utils/countingTransfer'

const row = (id: number, byOrder: Record<number, [string, string]>): PdfExportRow => ({
    jobId: id,
    jobReference: `JOB-${String(id).padStart(4, '0')}`,
    jobStatus: 'TRANSFERT',
    byOrder: Object.fromEntries(Object.entries(byOrder).map(([o, [status, team]]) => [o, { status, team }])),
})

const rows = [
    row(1, { 1: ['TERMINE', 'eq1'], 2: ['TERMINE', 'eq2'], 3: ['ENTAME', 'eq3'] }),
    row(2, { 1: ['TRANSFERT', 'eq1'], 2: ['PRET', 'eq2'] }),
    row(3, { 1: ['AFFECTE', ''], 2: ['TERMINE', 'eq2'] }),
    row(4, { 1: ['EN ATTENTE', ''] }),
]

describe('countingTransfer', () => {
    it('tout sauf TERMINE est exportable', () => {
        expect(isExportable('ENTAME')).toBe(true)
        expect(isExportable('EN ATTENTE')).toBe(true)
        expect(isExportable('TERMINE')).toBe(false)
        expect(NOT_FINISHED_STATUSES).not.toContain('TERMINE')
    })

    it('libellés', () => {
        expect(countingLabel(1)).toBe('1er comptage')
        expect(countingLabel(4)).toBe('4e comptage')
    })

    it('options : comptages avec des jobs non terminés', () => {
        expect(countingOptions(rows)).toEqual([
            { order: 1, label: '1er comptage', count: 3 },
            { order: 2, label: '2e comptage', count: 1 },
            { order: 3, label: '3e comptage', count: 1 },
        ])
    })

    it('lignes du comptage, sans les terminés, filtre de statut', () => {
        expect(tableRowsFor(rows, 1).map((r) => r.jobId)).toEqual([2, 3, 4])
        expect(tableRowsFor(rows, 1, 'AFFECTE').map((r) => r.jobId)).toEqual([3])
        expect(tableRowsFor(rows, 1)[1].team).toBe('-')
        expect(tableRowsFor(rows, null)).toEqual([])
    })

    it('répartition par statut dans l’ordre du cycle', () => {
        expect(statusBreakdown(rows, 1)).toEqual([
            { status: 'EN ATTENTE', count: 1 },
            { status: 'AFFECTE', count: 1 },
            { status: 'TRANSFERT', count: 1 },
        ])
    })

    it('sélection du DataTable : Set d’ids ou lignes', () => {
        expect(selectedJobIds(new Set(['2', 3, '2']))).toEqual([2, 3])
        expect(selectedJobIds([{ jobId: 5 }, { _rowId: 6 }])).toEqual([5, 6])
    })
})
