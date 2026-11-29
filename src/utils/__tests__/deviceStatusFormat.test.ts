import { describe, it, expect } from 'vitest'
import { formatBattery, formatSecondsAgo, toDeviceStatusRow } from '../deviceStatusFormat'
import type { DeviceStatusApiRow } from '@/models/Device'

const apiRow = (overrides: Partial<DeviceStatusApiRow> = {}): DeviceStatusApiRow => ({
    device_id: 'PDA-001',
    label: 'Zebra 1',
    status: 'online',
    last_seen_at: '2026-11-29T10:00:00Z',
    seconds_since_last_seen: 42,
    battery_level: 85,
    is_charging: false,
    app_version: '1.4.2',
    user: { id: 3, username: 'pda1', display_name: 'Ali Ben' },
    warehouse: { id: 1, reference: 'WH-CASA', name: 'Entrepôt Casablanca' },
    inventory: { id: 35, reference: 'INV-dbb34d', label: 'Inventaire GENERAL' },
    ...overrides,
})

describe('formatSecondsAgo', () => {
    it.each([
        [0, 'il y a 0 s'],
        [59, 'il y a 59 s'],
        [60, 'il y a 1 min'],
        [3599, 'il y a 59 min'],
        [3600 + 5 * 60, 'il y a 1 h 05'],
        [3 * 86400, 'il y a 3 j'],
    ])('%s s -> %s', (seconds, expected) => {
        expect(formatSecondsAgo(seconds)).toBe(expected)
    })

    it('valeur inconnue', () => {
        expect(formatSecondsAgo(null)).toBe('-')
    })
})

describe('formatBattery', () => {
    it('niveau, en charge, inconnu', () => {
        expect(formatBattery(85, false)).toBe('85 %')
        expect(formatBattery(20, true)).toBe('20 % (en charge)')
        expect(formatBattery(null, false)).toBe('-')
        expect(formatBattery(null, true)).toBe('En charge')
    })
})

describe('toDeviceStatusRow', () => {
    it('ligne complète', () => {
        expect(toDeviceStatusRow(apiRow())).toMatchObject({
            id: 'PDA-001',
            status: 'online',
            statusLabel: 'En ligne',
            device: 'Zebra 1 (PDA-001)',
            user: 'Ali Ben',
            warehouse: 'Entrepôt Casablanca',
            inventory: 'INV-dbb34d',
            battery: '85 %',
            appVersion: '1.4.2',
            lastSeen: 'il y a 42 s',
        })
    })

    it('appareil sans libellé ni affectation, hors ligne', () => {
        const row = toDeviceStatusRow(apiRow({
            label: null, status: 'offline', user: null, warehouse: null, inventory: null,
            app_version: null, battery_level: null, seconds_since_last_seen: 600,
        }))
        expect(row).toMatchObject({
            device: 'PDA-001',
            statusLabel: 'Hors ligne',
            user: '-',
            warehouse: '-',
            inventory: '-',
            appVersion: '-',
            battery: '-',
            lastSeen: 'il y a 10 min',
        })
    })
})
