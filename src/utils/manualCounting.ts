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

/** Magasin de l'inventaire à partir de la référence présente dans l'URL */
export function findWarehouse<T extends { reference: string }>(warehouses: T[], reference: string | undefined): T | null {
    return reference ? warehouses.find((w) => w.reference === reference) ?? null : null
}

/** Jobs clôturés (statut TERMINE) parmi ceux du magasin */
export const closedJobsCount = (jobs: Pick<ManualCountingJob, 'job_status'>[]): number =>
    jobs.filter((j) => j.job_status === 'TERMINE').length

export function progressPercent(context: Pick<ManualCountingContext, 'locations_total' | 'locations_terminated'> | null): number {
    if (!context || !context.locations_total) return 0
    return Math.round((context.locations_terminated / context.locations_total) * 100)
}

/** Clôture : tous les emplacements terminés (backend) et 1 ou 2 personnes choisies */
export function canSubmitClose(context: ManualCountingContext | null, personnesIds: number[]): boolean {
    return !!context?.can_close && personnesIds.length >= 1 && personnesIds.length <= 2
}

export const isClosed = (context: ManualCountingContext | null): boolean => context?.assignment_status === 'TERMINE'
