import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { push, replace, listJobs, getContext, fetchInventoryByReference } = vi.hoisted(() => ({
    push: vi.fn(),
    replace: vi.fn(),
    listJobs: vi.fn(),
    getContext: vi.fn(),
    fetchInventoryByReference: vi.fn(),
}))

vi.mock('@SMATCH-Digital-dev/vue-system-design', () => ({
    Alert: { props: ['message'], template: '<p role="alert">{{ message }}</p>' },
    Button: { template: '<button><slot /></button>' },
}))
vi.mock('@/components/MdiIcon.vue', () => ({ default: { template: '<i />' } }))
vi.mock('@/services/alertService', () => ({ alertService: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/stores/inventory', () => ({ useInventoryStore: () => ({ fetchInventoryByReference }) }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push, replace }) }))
vi.mock('@/services/ManualCountingService', () => ({
    ManualCountingService: { listJobs, getContext, listPersonnes: vi.fn().mockResolvedValue([]) },
}))

import ManualCounting from '@/views/Inventory/ManualCounting.vue'

const WAREHOUSES = [
    { id: 7, reference: 'WH-RAB-EHF', warehouse_name: 'Rabat EHF' },
    { id: 8, reference: 'WH-TAN', warehouse_name: 'Tanger' },
]
const job = (reference: string, status = 'ENTAME') => ({
    job_id: Number(reference.slice(-1)), job_reference: reference, job_status: status,
    assignments: [{ assignment_id: 100, counting_order: 1, status, team: 'equipe-1001' }],
})
const mountPage = async (warehouse?: string) => {
    const wrapper = mount(ManualCounting, { props: { reference: 'INV-1', warehouse } })
    await flushPromises()
    return wrapper
}

describe('page de clôture des comptages, par magasin', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        fetchInventoryByReference.mockResolvedValue({ id: 3, warehouses: WAREHOUSES })
        listJobs.mockImplementation(async (_inv: number, warehouseId: number) =>
            warehouseId === 7 ? [job('JOB-1', 'TERMINE'), job('JOB-2')] : [job('JOB-3')])
        getContext.mockResolvedValue({
            assignment_id: 100, assignment_status: 'ENTAME', job_reference: 'JOB-2', counting_order: 1, locations: [],
            locations_total: 1, locations_terminated: 0, counting_details_total: 0, can_close: false,
        })
    })

    it('ne charge que les jobs du magasin de l’URL', async () => {
        const wrapper = await mountPage('WH-RAB-EHF')
        expect(listJobs.mock.calls).toEqual([[3, 7]])
        expect(wrapper.text()).toContain('JOB-2')
        expect(wrapper.text()).not.toContain('JOB-3')
        expect(wrapper.text()).toContain('1 / 2 job(s) terminé(s)')
    })

    it('sans magasin : demande de choisir, sans lister les jobs de tous les magasins', async () => {
        const wrapper = await mountPage()
        expect(listJobs).not.toHaveBeenCalled()
        await wrapper.find('select').setValue('WH-TAN')
        expect(push).toHaveBeenCalledWith({
            name: 'inventory-manual-counting-warehouse', params: { reference: 'INV-1', warehouse: 'WH-TAN' },
        })
    })

    it('inventaire à un seul magasin : ouvre directement ce magasin', async () => {
        fetchInventoryByReference.mockResolvedValue({ id: 3, warehouses: [WAREHOUSES[0]] })
        await mountPage()
        expect(replace).toHaveBeenCalledWith({
            name: 'inventory-manual-counting-warehouse', params: { reference: 'INV-1', warehouse: 'WH-RAB-EHF' },
        })
    })

    it('changer de magasin vide le comptage sélectionné', async () => {
        const wrapper = await mountPage('WH-RAB-EHF')
        await wrapper.find('[data-test=mode-single]').trigger('click')
        await wrapper.findAll('aside button')[1].trigger('click')
        await flushPromises()
        expect(wrapper.text()).toContain('4. Clôturer le comptage')
        await wrapper.setProps({ warehouse: 'WH-TAN' })
        await flushPromises()
        expect(wrapper.text()).toContain('JOB-3')
        expect(wrapper.text()).not.toContain('JOB-2')
        expect(wrapper.text()).not.toContain('4. Clôturer le comptage')
    })

    it('ignore les jobs arrivés en retard d’un autre magasin', async () => {
        let resolveRabat: (v: unknown) => void = () => undefined
        listJobs.mockImplementation((_inv: number, id: number) =>
            id === 7 ? new Promise((r) => { resolveRabat = r }) : Promise.resolve([job('JOB-3')]))
        const wrapper = await mountPage('WH-RAB-EHF')
        await wrapper.setProps({ warehouse: 'WH-TAN' })
        await flushPromises()
        resolveRabat([job('JOB-2')])
        await flushPromises()
        expect(wrapper.text()).toContain('JOB-3')
        expect(wrapper.text()).not.toContain('JOB-2')
    })

    it('magasin étranger à l’inventaire : message clair, aucun job chargé', async () => {
        const wrapper = await mountPage('WH-INCONNU')
        expect(wrapper.find('[role=alert]').text()).toContain('WH-INCONNU')
        expect(listJobs).not.toHaveBeenCalled()
    })
})
