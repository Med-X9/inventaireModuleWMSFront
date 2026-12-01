/**
 * Page « Saisie manuelle d'un comptage » : fonctions pures (testables).
 */
import type { ManualCountingContext, ManualCountingJob } from '@/services/ManualCountingService'

export const countingLabel = (order: number | null | undefined): string =>
    !order ? '-' : order === 1 ? '1er comptage' : `${order}e comptage`

/** Recherche d'un job par référence (insensible à la casse) */
export function filterJobs(jobs: ManualCountingJob[], search: string): ManualCountingJob[] {
    const q = search.trim().toLowerCase()
    return q ? jobs.filter((j) => j.job_reference.toLowerCase().includes(q)) : jobs
}

export function progressPercent(context: Pick<ManualCountingContext, 'locations_total' | 'locations_terminated'> | null): number {
    if (!context || !context.locations_total) return 0
    return Math.round((context.locations_terminated / context.locations_total) * 100)
}

/** Clôture : tous les emplacements terminés (backend) et 1 ou 2 personnes choisies */
export function canSubmitClose(context: ManualCountingContext | null, personnesIds: number[]): boolean {
    return !!context?.can_close && personnesIds.length >= 1 && personnesIds.length <= 2
}

export const isClosed = (context: ManualCountingContext | null): boolean => context?.assignment_status === 'TERMINE'
