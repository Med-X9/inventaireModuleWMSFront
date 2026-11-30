/**
 * Page « Transfert des comptages » : jobs d'un comptage dont l'assignment n'est pas terminé
 * (EN ATTENTE … ENTAME). Fonctions pures (testables).
 */
import type { PdfExportRow } from '@/composables/usePdfExportJobs'

/** Statut exclu : un comptage terminé n'a plus de fiche à imprimer */
export const FINISHED_STATUS = 'TERMINE'

/** Statuts envoyés à l'API PDF : tous sauf TERMINE */
export const NOT_FINISHED_STATUSES = ['EN ATTENTE', 'AFFECTE', 'PRET', 'TRANSFERT', 'ENTAME', 'BLOQUE', 'DEBLOQUE']

export const isExportable = (status: string | null | undefined): boolean =>
    !!status && status !== FINISHED_STATUS

export interface CountingOption {
    order: number
    label: string
    count: number
}

export interface TransferTableRow {
    _rowId: number
    jobId: number
    job: string
    jobStatus: string
    status: string
    team: string
}

export function countingLabel(order: number): string {
    return order === 1 ? '1er comptage' : `${order}e comptage`
}

/** Comptages ayant au moins un job non terminé, triés, avec le nombre de jobs. */
export function countingOptions(rows: PdfExportRow[]): CountingOption[] {
    const counts = new Map<number, number>()
    for (const row of rows) {
        for (const [order, assignment] of Object.entries(row.byOrder)) {
            if (isExportable(assignment.status)) {
                counts.set(Number(order), (counts.get(Number(order)) ?? 0) + 1)
            }
        }
    }
    return Array.from(counts.entries())
        .sort(([a], [b]) => a - b)
        .map(([order, count]) => ({ order, label: countingLabel(order), count }))
}

/** Lignes du tableau pour un comptage (jobs non terminés), filtre de statut optionnel. */
export function tableRowsFor(rows: PdfExportRow[], order: number | null, status: string | null = null): TransferTableRow[] {
    if (order == null) return []
    const result: TransferTableRow[] = []
    for (const row of rows) {
        const assignment = row.byOrder[order]
        if (!assignment || !isExportable(assignment.status)) continue
        if (status && assignment.status !== status) continue
        result.push({
            _rowId: row.jobId,
            jobId: row.jobId,
            job: row.jobReference,
            jobStatus: row.jobStatus ?? '-',
            status: assignment.status,
            team: assignment.team || '-',
        })
    }
    return result
}

/** Répartition par statut des jobs non terminés d'un comptage (pastilles de filtre). */
export function statusBreakdown(rows: PdfExportRow[], order: number | null): Array<{ status: string; count: number }> {
    const counts = new Map<string, number>()
    for (const row of tableRowsFor(rows, order)) {
        counts.set(row.status, (counts.get(row.status) ?? 0) + 1)
    }
    const rank = (s: string) => {
        const i = NOT_FINISHED_STATUSES.indexOf(s)
        return i === -1 ? NOT_FINISHED_STATUSES.length : i
    }
    return Array.from(counts.entries())
        .sort(([a], [b]) => rank(a) - rank(b))
        .map(([status, count]) => ({ status, count }))
}

/** IDs de jobs sélectionnés, depuis l'événement selection-changed du DataTable. */
export function selectedJobIds(selection: Set<string | number> | Array<{ jobId?: number; _rowId?: number | string }>): number[] {
    const raw = selection instanceof Set
        ? Array.from(selection)
        : selection.map((r) => r.jobId ?? r._rowId)
    return Array.from(new Set(raw.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0)))
}
