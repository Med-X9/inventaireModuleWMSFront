/**
 * Service : supervision des PDA (statut online / offline calculé côté serveur).
 */
import axiosInstance from '@/utils/axiosConfig'
import API from '@/api'
import { logger } from '@/services/loggerService'
import type { DeviceStatusParams, DeviceStatusResponse } from '@/models/Device'

export class DeviceService {
    /**
     * Liste des PDA avec leur statut.
     *
     * @param params - status (online | offline | all), warehouse_id, inventory_id (optionnels)
     */
    static async getStatus(params: DeviceStatusParams = {}): Promise<DeviceStatusResponse> {
        const query: Record<string, string | number> = {}
        if (params.status && params.status !== 'all') query.status = params.status
        if (params.warehouse_id) query.warehouse_id = params.warehouse_id
        if (params.inventory_id) query.inventory_id = params.inventory_id

        try {
            const response = await axiosInstance.get<DeviceStatusResponse>(API.endpoints.devices.status, {
                params: query,
            })
            return response.data
        } catch (error) {
            logger.error('Erreur lors de la récupération du statut des PDA', error)
            throw error
        }
    }
}
