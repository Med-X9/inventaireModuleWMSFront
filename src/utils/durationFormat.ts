/**
 * Durée lisible : « 45 s », « 12 min », « 1 h 05 », « 2 j 3 h ». « - » si inconnue.
 */
export function formatDuration(seconds: number | null | undefined): string {
    if (seconds === null || seconds === undefined || Number.isNaN(seconds)) return '-'
    const s = Math.max(0, Math.floor(seconds))
    if (s < 60) return `${s} s`
    const minutes = Math.floor(s / 60)
    if (minutes < 60) return `${minutes} min`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return `${hours} h ${String(minutes % 60).padStart(2, '0')}`
    return `${Math.floor(hours / 24)} j ${hours % 24} h`
}

/** Durée d'un job : « 58 min », « 30 min (en cours) », « - » si non entamé */
export function formatJobDuration(seconds: number | null | undefined, inProgress: boolean): string {
    const text = formatDuration(seconds)
    return inProgress && text !== '-' ? `${text} (en cours)` : text
}
