import { describe, expect, it } from 'vitest'
import { canSubmitClose, countingLabel, filterJobs, isClosed, progressPercent } from '@/utils/manualCounting'
import type { ManualCountingContext, ManualCountingJob } from '@/services/ManualCountingService'

const ctx = (over: Partial<ManualCountingContext> = {}): ManualCountingContext => ({
    assignment_id: 1, assignment_status: 'ENTAME', job_id: 1, job_reference: 'JOB-0001', counting_order: 1,
    count_mode: 'par article', team: 'eq1', locations: [], locations_total: 4, locations_terminated: 1,
    counting_details_total: 0, can_close: false, ...over,
})

describe('saisie manuelle du comptage', () => {
    it('libellés de comptage', () => {
        expect(countingLabel(1)).toBe('1er comptage')
        expect(countingLabel(3)).toBe('3e comptage')
        expect(countingLabel(null)).toBe('-')
    })

    it('recherche de job', () => {
        const jobs = [{ job_reference: 'JOB-0001' }, { job_reference: 'JOB-0012' }] as ManualCountingJob[]
        expect(filterJobs(jobs, 'job-00').map((j) => j.job_reference)).toEqual(['JOB-0001', 'JOB-0012'])
        expect(filterJobs(jobs, '0012').map((j) => j.job_reference)).toEqual(['JOB-0012'])
        expect(filterJobs(jobs, '')).toHaveLength(2)
    })

    it('progression des emplacements', () => {
        expect(progressPercent(ctx())).toBe(25)
        expect(progressPercent(ctx({ locations_total: 0 }))).toBe(0)
        expect(progressPercent(null)).toBe(0)
    })

    it('clôture : tous les emplacements terminés et 1 à 2 personnes', () => {
        expect(canSubmitClose(ctx({ can_close: true }), [5])).toBe(true)
        expect(canSubmitClose(ctx({ can_close: true }), [])).toBe(false)
        expect(canSubmitClose(ctx({ can_close: true }), [1, 2, 3])).toBe(false)
        expect(canSubmitClose(ctx({ can_close: false }), [5])).toBe(false)
        expect(isClosed(ctx({ assignment_status: 'TERMINE' }))).toBe(true)
    })
})
