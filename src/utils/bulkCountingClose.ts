/**
 * Clôture groupée : un même comptage clôturé sur plusieurs jobs d'un magasin (fonctions pures).
 */
import type { ManualCountingContext, ManualCountingJob } from '@/services/ManualCountingService'

export interface BulkRow {
    assignmentId: number
    jobReference: string
    status: string
    team: string | null
}

type Progress = Pick<ManualCountingContext, 'assignment_status' | 'locations_total' | 'locations_terminated' | 'counting_details_total'>

/** ready : clôturable ; remaining : emplacements à terminer ; empty : aucun emplacement ; closed : déjà clôturé */
export type BulkState = 'ready' | 'remaining' | 'empty' | 'closed'

/** Ordres de comptage présents sur les jobs, triés */
export function countingOrders(jobs: ManualCountingJob[]): number[] {
    const orders = jobs.flatMap((j) => j.assignments.map((a) => a.counting_order)).filter((o): o is number => !!o)
    return [...new Set(orders)].sort((a, b) => a - b)
}

/** Comptages encore ouverts, pour l'ordre choisi */
export function openRows(jobs: ManualCountingJob[], order: number | null): BulkRow[] {
    return jobs.flatMap((j) =>
        j.assignments
            .filter((a) => a.counting_order === order && a.status !== 'TERMINE')
            .map((a) => ({ assignmentId: a.assignment_id, jobReference: j.job_reference, status: a.status, team: a.team }))
    )
}

export function bulkState(context: Progress): BulkState {
    if (context.assignment_status === 'TERMINE') return 'closed'
    if (!context.locations_total) return 'empty'
    return context.locations_terminated === context.locations_total ? 'ready' : 'remaining'
}

/** Un job avec des emplacements restants n'est clôturé que si l'utilisateur a demandé de les terminer */
export function canBulkClose(context: Progress | undefined, terminateRemaining: boolean): boolean {
    if (!context) return false
    const state = bulkState(context)
    return state === 'ready' || (state === 'remaining' && terminateRemaining)
}

/** Exécute `task` sur chaque élément, `limit` à la fois ; s'arrête entre deux éléments si `stopped()` */
export async function runLimited<T>(items: T[], limit: number, task: (item: T) => Promise<void>, stopped: () => boolean = () => false) {
    const queue = [...items]
    const worker = async () => {
        while (queue.length && !stopped()) await task(queue.shift() as T)
    }
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
}
