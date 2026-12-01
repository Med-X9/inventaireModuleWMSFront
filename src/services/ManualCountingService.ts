/**
 * Saisie manuelle d'un comptage : import du fichier Excel exporté par le PDA,
 * emplacements marqués terminés, clôture du comptage.
 */
import axiosInstance from '@/utils/axiosConfig'
import API from '@/api'

export interface ManualCountingAssignment {
    assignment_id: number
    counting_order: number | null
    status: string
    team: string | null
}

export interface ManualCountingJob {
    job_id: number
    job_reference: string
    job_status: string
    assignments: ManualCountingAssignment[]
}

export interface ManualCountingLocation {
    job_detail_id: number
    location_id: number
    location_reference: string
    status: string
    counting_details_count: number
}

export interface ManualCountingContext {
    assignment_id: number
    assignment_status: string
    job_id: number
    job_reference: string
    counting_order: number
    count_mode: string
    team: string | null
    locations: ManualCountingLocation[]
    locations_total: number
    locations_terminated: number
    counting_details_total: number
    can_close: boolean
}

export interface ManualCountingImportResult {
    success: boolean
    format: string
    rows_read: number
    created: number
    updated: number
    errors: string[]
    warnings: string[]
}

export interface Personne {
    id: number
    reference: string
    full_name: string | null
    numero: string
}

const base = (inventoryId: number) => `${API.endpoints.inventory.base}${inventoryId}/manual-counting/`

export class ManualCountingService {
    static async listJobs(inventoryId: number, warehouseId?: number | null): Promise<ManualCountingJob[]> {
        const response = await axiosInstance.get(`${base(inventoryId)}jobs/`, {
            params: warehouseId ? { warehouse_id: warehouseId } : {},
        })
        return response.data?.data ?? []
    }

    static async getContext(inventoryId: number, assignmentId: number): Promise<ManualCountingContext> {
        const response = await axiosInstance.get(`${base(inventoryId)}assignments/${assignmentId}/`)
        return response.data.data
    }

    /** Import : en cas de lignes en erreur, le backend répond 400 avec le détail dans `data` */
    static async importFile(inventoryId: number, assignmentId: number, file: File): Promise<ManualCountingImportResult> {
        const form = new FormData()
        form.append('file', file)
        try {
            const response = await axiosInstance.post(`${base(inventoryId)}assignments/${assignmentId}/import/`, form, {
                headers: { 'Content-Type': 'multipart/form-data' },
            })
            return response.data.data
        } catch (error: any) {
            const body = error?.response?.data
            if (body?.data && Array.isArray(body.data.errors)) return body.data as ManualCountingImportResult
            throw error
        }
    }

    static async terminateLocations(inventoryId: number, assignmentId: number, jobDetailIds: number[] | 'all'): Promise<number> {
        const payload = jobDetailIds === 'all' ? { all: true } : { job_detail_ids: jobDetailIds }
        const response = await axiosInstance.post(`${base(inventoryId)}assignments/${assignmentId}/terminate-locations/`, payload)
        return response.data?.data?.updated ?? 0
    }

    static async close(inventoryId: number, assignmentId: number, personnesIds: number[]): Promise<{ job_closed: boolean }> {
        const response = await axiosInstance.post(`${base(inventoryId)}assignments/${assignmentId}/close/`, {
            personnes_ids: personnesIds,
        })
        return response.data.data
    }

    static async listPersonnes(): Promise<Personne[]> {
        const response = await axiosInstance.get('/web/api/manual-counting/personnes/')
        return response.data?.data ?? []
    }
}
