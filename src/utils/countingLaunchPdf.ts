/**
 * Export PDF proposé juste après le lancement du N-ième comptage :
 * fiches du comptage N pour les jobs lancés.
 */
export interface LaunchedPdfExport {
    countingOrder: number
    jobIds: number[]
}

export function launchedPdfExport(
    countingOrder: number | null | undefined,
    jobIds: number[]
): LaunchedPdfExport | null {
    const ids = Array.from(new Set(jobIds.filter((id) => Number.isInteger(id) && id > 0)))
    if (!countingOrder || countingOrder < 1 || ids.length === 0) return null
    return { countingOrder, jobIds: ids }
}
