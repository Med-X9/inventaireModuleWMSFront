import { describe, expect, it } from 'vitest'
import { batteryFillPercent, batteryTone, initials } from '@/utils/deviceStatusFormat'
import { deviceSupervisionLink, safeReturnPath } from '@/utils/deviceSupervisionLink'

describe('cartes PDA', () => {
    it('couleur de batterie', () => {
        expect(batteryTone(85)).toBe('good')
        expect(batteryTone(50)).toBe('good')
        expect(batteryTone(30)).toBe('medium')
        expect(batteryTone(19)).toBe('low')
        expect(batteryTone(null)).toBe('unknown')
    })

    it('remplissage borné', () => {
        expect(batteryFillPercent(130)).toBe(100)
        expect(batteryFillPercent(-5)).toBe(0)
        expect(batteryFillPercent(42.6)).toBe(43)
        expect(batteryFillPercent(undefined)).toBe(0)
    })

    it('initiales', () => {
        expect(initials('Mohammed Alami')).toBe('MA')
        expect(initials('pda_sync')).toBe('PS')
        expect(initials('-')).toBe('?')
        expect(initials(null)).toBe('?')
    })

    it('lien et retour sûr', () => {
        expect(deviceSupervisionLink('/inventory/INV-1/WH-1/results'))
            .toEqual({ name: 'device-status', query: { from: '/inventory/INV-1/WH-1/results' } })
        expect(deviceSupervisionLink()).toEqual({ name: 'device-status' })
        expect(safeReturnPath('/inventory/x')).toBe('/inventory/x')
        expect(safeReturnPath('//evil.com')).toBeNull()
        expect(safeReturnPath('https://evil.com')).toBeNull()
        expect(safeReturnPath(undefined)).toBeNull()
    })
})

describe('visibilité du bouton Supervision PDA', () => {
    it('selon le rôle', async () => {
        const { canAccessRoute } = await import('@/constants/roles')
        const { canOpenDeviceSupervision } = await import('@/utils/deviceSupervisionLink')
        expect(canOpenDeviceSupervision(canAccessRoute, ['admin'])).toBe(true)
        expect(canOpenDeviceSupervision(canAccessRoute, ['superviseur'])).toBe(true)
        expect(canOpenDeviceSupervision(canAccessRoute, ['direction'])).toBe(false)
    })
})
