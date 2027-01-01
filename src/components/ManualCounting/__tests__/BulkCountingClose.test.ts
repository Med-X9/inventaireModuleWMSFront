import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getContext, terminateLocations, close, confirm } = vi.hoisted(() => ({
    getContext: vi.fn(), terminateLocations: vi.fn(), close: vi.fn(), confirm: vi.fn(),
}))
vi.mock('@SMATCH-Digital-dev/vue-system-design', () => ({
    Alert: { props: ['message'], template: '<p role="alert">{{ message }}</p>' },
    Button: { template: '<button><slot /></button>' },
}))
vi.mock('@/components/MdiIcon.vue', () => ({ default: { template: '<i />' } }))
vi.mock('@/services/alertService', () => ({ alertService: { confirm } }))
vi.mock('@/services/ManualCountingService', () => ({ ManualCountingService: { getContext, terminateLocations, close } }))

import BulkCountingClose from '@/components/ManualCounting/BulkCountingClose.vue'

// 11 et 12 : prêts ; 13 : 1 emplacement sur 3 ; 14 : pas commencé, aucune saisie ; 15 : déjà clôturé
const assignment = (id: number, status = 'ENTAME', order = 1) => ({ assignment_id: id, counting_order: order, status, team: 'equipe-1001' })
const JOBS = [
    { job_id: 1, job_reference: 'JOB-1', job_status: 'ENTAME', assignments: [assignment(11), assignment(21, 'TRANSFERT', 2)] },
    { job_id: 2, job_reference: 'JOB-2', job_status: 'ENTAME', assignments: [assignment(12)] },
    { job_id: 3, job_reference: 'JOB-3', job_status: 'ENTAME', assignments: [assignment(13)] },
    { job_id: 4, job_reference: 'JOB-4', job_status: 'TRANSFERT', assignments: [assignment(14, 'TRANSFERT')] },
    { job_id: 5, job_reference: 'JOB-5', job_status: 'TERMINE', assignments: [assignment(15, 'TERMINE')] },
]
const PROGRESS: Record<number, [number, number, number]> = { 11: [2, 2, 5], 12: [1, 1, 3], 13: [1, 3, 2], 14: [0, 4, 0], 21: [2, 2, 1] }

const mountPanel = async () => {
    const wrapper = mount(BulkCountingClose, {
        props: { inventoryId: 3, warehouseName: 'Rabat EHF', jobs: JOBS, personnes: [{ id: 5, reference: 'P5', full_name: 'Ali', numero: '1' }] },
    })
    await flushPromises()
    return wrapper
}
type Panel = Awaited<ReturnType<typeof mountPanel>>
const click = async (w: Panel, name: string) => {
    await w.find(`[data-test=${name}]`).trigger('click')
    await flushPromises()
}

describe('clôture groupée', () => {
    beforeEach(() => {
        vi.resetAllMocks()
        confirm.mockResolvedValue({ isConfirmed: true })
        close.mockResolvedValue({ job_closed: true })
        terminateLocations.mockResolvedValue(1)
        getContext.mockImplementation(async (_i: number, id: number) => ({
            assignment_id: id, assignment_status: 'ENTAME',
            locations_terminated: PROGRESS[id][0], locations_total: PROGRESS[id][1], counting_details_total: PROGRESS[id][2],
        }))
    })

    it('ne lit d’office que les comptages commencés et masque ceux déjà clôturés', async () => {
        const w = await mountPanel()
        expect(getContext.mock.calls.map((c) => c[1])).toEqual([11, 12, 13])
        expect(w.text()).not.toContain('JOB-5')
    })

    it('clôture en une fois les jobs prêts, avec les mêmes personnes', async () => {
        const w = await mountPanel()
        await click(w, 'select-ready')
        await click(w, 'personne')
        await click(w, 'close')
        expect(close.mock.calls).toEqual([[3, 11, [5]], [3, 12, [5]]])
        expect(terminateLocations).not.toHaveBeenCalled()
        expect(w.find('[data-test=report]').text()).toContain('2 job(s) clôturé(s)')
        expect(w.emitted('closed')).toHaveLength(1)
        expect(w.emitted('busy')).toEqual([[true], [false]])
    })

    it('ne clôture pas un job incomplet sans l’option', async () => {
        const w = await mountPanel()
        await click(w, 'select-all')
        await click(w, 'personne')
        expect(w.text()).toContain('2 job(s) sélectionné(s) ne peuvent pas être clôturés')
        await click(w, 'close')
        expect(close.mock.calls.map((c) => c[1])).toEqual([11, 12])
    })

    it('avec l’option : termine les emplacements restants, et prévient avant', async () => {
        const w = await mountPanel()
        await click(w, 'select-all')
        await click(w, 'personne')
        await w.find('[data-test=terminate]').setValue(true)
        await click(w, 'close')
        expect(confirm.mock.calls[0][0].text).toContain('6 emplacement(s) non terminé(s)')
        expect(confirm.mock.calls[0][0].text).toContain('1 job(s) sans aucune saisie')
        expect(terminateLocations.mock.calls).toEqual([[3, 13, 'all'], [3, 14, 'all']])
        expect(close.mock.calls.map((c) => c[1])).toEqual([11, 12, 13, 14])
    })

    it('un refus n’arrête pas les jobs suivants et affiche la raison', async () => {
        close.mockRejectedValueOnce({ response: { data: { message: 'Ce comptage est déjà clôturé.' } } })
        const w = await mountPanel()
        await click(w, 'select-ready')
        await click(w, 'personne')
        await click(w, 'close')
        expect(close).toHaveBeenCalledTimes(2)
        expect(w.find('[data-test=report]').text()).toContain('JOB-1 : Ce comptage est déjà clôturé.')
    })

    it('rien n’est clôturé si la confirmation est annulée', async () => {
        confirm.mockResolvedValue({ isConfirmed: false })
        const w = await mountPanel()
        await click(w, 'select-ready')
        await click(w, 'personne')
        await click(w, 'close')
        expect(close).not.toHaveBeenCalled()
    })

    it('changer de comptage vide la sélection et ne montre que ses jobs', async () => {
        const w = await mountPanel()
        await click(w, 'select-ready')
        await w.findAll('[data-test=order]')[1].trigger('click')
        await flushPromises()
        expect(w.text()).toContain('Jobs (0 sélectionné(s))')
        expect(w.text()).toContain('JOB-1')
        expect(w.text()).not.toContain('JOB-2')
    })
})
