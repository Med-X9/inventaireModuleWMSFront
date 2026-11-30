/**
 * Mise en forme des lignes de supervision des PDA (fonctions pures, testées).
 */
import type { DeviceStatusApiRow, DeviceStatusRow } from '@/models/Device'

/** « il y a 45 s », « il y a 3 min », « il y a 2 h 05 », « il y a 3 j » */
export function formatSecondsAgo(seconds: number | null | undefined): string {
    if (seconds === null || seconds === undefined || Number.isNaN(seconds)) return '-'
    const s = Math.max(0, Math.floor(seconds))
    if (s < 60) return `il y a ${s} s`
    const minutes = Math.floor(s / 60)
    if (minutes < 60) return `il y a ${minutes} min`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return `il y a ${hours} h ${String(minutes % 60).padStart(2, '0')}`
    return `il y a ${Math.floor(hours / 24)} j`
}

/** « 85 % », « 85 % (en charge) », « - » si inconnu */
export function formatBattery(level: number | null | undefined, isCharging: boolean): string {
    if (level === null || level === undefined) return isCharging ? 'En charge' : '-'
    return isCharging ? `${level} % (en charge)` : `${level} %`
}

export function toDeviceStatusRow(row: DeviceStatusApiRow): DeviceStatusRow {
    return {
        id: row.device_id,
        status: row.status,
        statusLabel: row.status === 'online' ? 'En ligne' : 'Hors ligne',
        device: row.label ? `${row.label} (${row.device_id})` : row.device_id,
        deviceId: row.device_id,
        user: row.user ? row.user.display_name || row.user.username : '-',
        warehouse: row.warehouse ? row.warehouse.name || row.warehouse.reference : '-',
        inventory: row.inventory ? row.inventory.reference || row.inventory.label : '-',
        battery: formatBattery(row.battery_level, row.is_charging),
        batteryLevel: row.battery_level,
        isCharging: row.is_charging,
        label: row.label,
        appVersion: row.app_version || '-',
        lastSeen: formatSecondsAgo(row.seconds_since_last_seen),
        lastSeenAt: row.last_seen_at,
        secondsSinceLastSeen: row.seconds_since_last_seen,
    }
}

export type BatteryTone = 'good' | 'medium' | 'low' | 'unknown'

/** Couleur de la batterie : ≥ 50 % bon, 20–49 % moyen, < 20 % faible */
export function batteryTone(level: number | null | undefined): BatteryTone {
    if (level === null || level === undefined || Number.isNaN(level)) return 'unknown'
    if (level >= 50) return 'good'
    if (level >= 20) return 'medium'
    return 'low'
}

/** Niveau borné 0–100 pour le remplissage de l'icône (0 si inconnu) */
export function batteryFillPercent(level: number | null | undefined): number {
    if (level === null || level === undefined || Number.isNaN(level)) return 0
    return Math.min(100, Math.max(0, Math.round(level)))
}

/** Initiales pour l'avatar de l'utilisateur (« Mohammed Alami » -> « MA ») */
export function initials(name: string | null | undefined): string {
    const parts = String(name ?? '').trim().split(/[\s._-]+/).filter(Boolean)
    if (parts.length === 0 || parts[0] === '-') return '?'
    return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase()
}
