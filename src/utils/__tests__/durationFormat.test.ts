import { describe, expect, it } from 'vitest'
import { formatDuration, formatJobDuration } from '@/utils/durationFormat'

describe('formatDuration', () => {
    it('secondes, minutes, heures, jours', () => {
        expect(formatDuration(45)).toBe('45 s')
        expect(formatDuration(3493)).toBe('58 min')
        expect(formatDuration(3900)).toBe('1 h 05')
        expect(formatDuration(2 * 86400 + 3 * 3600)).toBe('2 j 3 h')
        expect(formatDuration(null)).toBe('-')
    })

    it('job en cours', () => {
        expect(formatJobDuration(1800, true)).toBe('30 min (en cours)')
        expect(formatJobDuration(1800, false)).toBe('30 min')
        expect(formatJobDuration(null, false)).toBe('-')
    })
})
