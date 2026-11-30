/**
 * Page « Transfert des comptages » : un seul tableau, filtré par le comptage choisi.
 * Fonctions pures (testables) : options du sélecteur, filtrage, recherche, pagination.
 */
import type { PdfExportRow } from '@/composables/usePdfExportJobs'

export interface CountingOption {
    order: number
    label: string
    count: number
}

export function countingLabel(order: number): string {
    return order === 1 ? '1er comptage' : `${order}e comptage`
}

/** Comptages qui ont au moins un job à transférer (statut dans `statuses`), triés. */
export function transferCountingOptions(rows: PdfExportRow[], statuses: string[]): CountingOption[] {
    const counts = new Map<number, number>()
    for (const row of rows) {
        for (const [order, assignment] of Object.entries(row.byOrder)) {
            if (statuses.includes(assignment.status)) {
                counts.set(Number(order), (counts.get(Number(order)) ?? 0) + 1)
            }
        }
    }
    return Array.from(counts.entries())
        .sort(([a], [b]) => a - b)
        .map(([order, count]) => ({ order, label: countingLabel(order), count }))
}

/** Jobs du comptage choisi à transférer, filtrés par la recherche (job, statut, équipe). */
export function transferRowsFor(
    rows: PdfExportRow[],
    order: number | null,
    statuses: string[],
    search = ''
): PdfExportRow[] {
    if (order == null) return []
    const q = search.trim().toLowerCase()
    return rows.filter((row) => {
        const assignment = row.byOrder[order]
        if (!assignment || !statuses.includes(assignment.status)) return false
        if (!q) return true
        return [row.jobReference, row.jobStatus ?? '', assignment.status, assignment.team]
            .some((value) => value.toLowerCase().includes(q))
    })
}

export function paginate<T>(items: T[], page: number, pageSize: number): { items: T[]; page: number; pages: number } {
    const pages = Math.max(1, Math.ceil(items.length / pageSize))
    const current = Math.min(Math.max(1, page), pages)
    const start = (current - 1) * pageSize
    return { items: items.slice(start, start + pageSize), page: current, pages }
}
