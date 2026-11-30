/**
 * Page « Supervision des PDA » : état de chaque appareil (en ligne / hors ligne).
 *
 * API : GET /web/api/devices/status/ — rafraîchissement automatique toutes les 30 s.
 */
import { onBeforeUnmount, ref, watch } from 'vue'
import { DeviceService } from '@/services/DeviceService'
import { logger } from '@/services/loggerService'
import { toDeviceStatusRow } from '@/utils/deviceStatusFormat'
import type { DeviceStatusFilter, DeviceStatusMeta, DeviceStatusRow } from '@/models/Device'

export const DEVICE_STATUS_REFRESH_MS = 30_000

export function useDeviceStatus() {
    const rows = ref<DeviceStatusRow[]>([])
    const meta = ref<DeviceStatusMeta | null>(null)
    const loading = ref(false)
    const errorMessage = ref<string | null>(null)
    const statusFilter = ref<DeviceStatusFilter>('all')
    const autoRefresh = ref(true)
    let timer: ReturnType<typeof setInterval> | null = null

    async function load() {
        loading.value = true
        errorMessage.value = null
        try {
            const response = await DeviceService.getStatus({ status: statusFilter.value })
            rows.value = (response.data ?? []).map(toDeviceStatusRow)
            meta.value = response.meta ?? null
        } catch (error: any) {
            logger.error('Erreur chargement supervision PDA', error)
            errorMessage.value =
                error?.response?.data?.message || error?.message || 'Impossible de charger l’état des PDA'
        } finally {
            loading.value = false
        }
    }

    function stopTimer() {
        if (timer) {
            clearInterval(timer)
            timer = null
        }
    }

    function startTimer() {
        stopTimer()
        if (autoRefresh.value) {
            timer = setInterval(() => {
                if (!loading.value) void load()
            }, DEVICE_STATUS_REFRESH_MS)
        }
    }

    watch(statusFilter, () => void load())
    watch(autoRefresh, startTimer)
    onBeforeUnmount(stopTimer)

    return { rows, meta, loading, errorMessage, statusFilter, autoRefresh, load, startTimer }
}
