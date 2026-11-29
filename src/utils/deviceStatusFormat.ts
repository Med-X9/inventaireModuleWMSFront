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
        appVersion: row.app_version || '-',
        lastSeen: formatSecondsAgo(row.seconds_since_last_seen),
        lastSeenAt: row.last_seen_at,
        secondsSinceLastSeen: row.seconds_since_last_seen,
    }
}
