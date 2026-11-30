/**
 * Supervision des PDA — API GET /web/api/devices/status/
 */

export type DeviceStatus = 'online' | 'offline'
export type DeviceStatusFilter = DeviceStatus | 'all'

export interface DeviceStatusApiRow {
    device_id: string
    label: string | null
    status: DeviceStatus
    last_seen_at: string
    seconds_since_last_seen: number
    battery_level: number | null
    is_charging: boolean
    app_version: string | null
    user: { id: number; username: string; display_name: string } | null
    warehouse: { id: number; reference: string; name: string } | null
    inventory: { id: number; reference: string; label: string } | null
}

export interface DeviceStatusMeta {
    total: number
    online_count: number
    offline_count: number
    offline_threshold_seconds: number
    generated_at: string
}

export interface DeviceStatusResponse {
    success: boolean
    message?: string
    data: DeviceStatusApiRow[]
    meta: DeviceStatusMeta
}

export interface DeviceStatusParams {
    status?: DeviceStatusFilter
    warehouse_id?: number
    inventory_id?: number
}

/** Ligne affichée dans le tableau */
export interface DeviceStatusRow {
    id: string
    status: DeviceStatus
    statusLabel: string
    device: string
    deviceId: string
    user: string
    warehouse: string
    inventory: string
    battery: string
    batteryLevel: number | null
    isCharging: boolean
    /** Nom de l'appareil (label), null si non renseigné */
    label: string | null
    appVersion: string
    lastSeen: string
    lastSeenAt: string
    secondsSinceLastSeen: number
}
