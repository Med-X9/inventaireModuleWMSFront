/**
 * Page « Supervision des PDA » : état de chaque appareil (en ligne / hors ligne).
 *
 * API : GET /web/api/devices/status/ — rafraîchissement automatique toutes les 30 s.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { DataTableColumn } from '@SMATCH-Digital-dev/vue-system-design'
import { DeviceService } from '@/services/DeviceService'
import { logger } from '@/services/loggerService'
import { toDeviceStatusRow } from '@/utils/deviceStatusFormat'
import type { DeviceStatusFilter, DeviceStatusMeta, DeviceStatusRow } from '@/models/Device'

export const DEVICE_STATUS_REFRESH_MS = 30_000

const DEVICE_STATUS_BADGE: Record<string, string> = {
    online: 'inline-flex items-center rounded-md bg-emerald-500 px-2 py-1 text-xs font-medium text-white',
    offline: 'inline-flex items-center rounded-md bg-red-500 px-2 py-1 text-xs font-medium text-white',
}

export function useDeviceStatus() {
    const rows = ref<DeviceStatusRow[]>([])
    const meta = ref<DeviceStatusMeta | null>(null)
    const loading = ref(false)
    const errorMessage = ref<string | null>(null)
    const statusFilter = ref<DeviceStatusFilter>('all')
    const autoRefresh = ref(true)
    let timer: ReturnType<typeof setInterval> | null = null

    const columns = computed<DataTableColumn[]>(() => [
        {
            headerName: 'Statut',
            field: 'statusLabel',
            sortable: true,
            filterable: true,
            dataType: 'text',
            width: 130,
            cellRenderer: ((paramsOrValue: any, column?: any, row?: any) => {
                const data = (row && column ? row : paramsOrValue?.data ?? paramsOrValue) as DeviceStatusRow | null
                if (!data || typeof data !== 'object') return '-'
                return `<span class="${DEVICE_STATUS_BADGE[data.status] ?? DEVICE_STATUS_BADGE.offline}">${data.statusLabel}</span>`
            }) as any,
        } as any,
        { headerName: 'Appareil', field: 'device', sortable: true, filterable: true, dataType: 'text', width: 220 },
        { headerName: 'Utilisateur', field: 'user', sortable: true, filterable: true, dataType: 'text', width: 180 },
        { headerName: 'Entrepôt', field: 'warehouse', sortable: true, filterable: true, dataType: 'text', width: 190 },
        { headerName: 'Inventaire', field: 'inventory', sortable: true, filterable: true, dataType: 'text', width: 170 },
        { headerName: 'Batterie', field: 'battery', sortable: true, filterable: true, dataType: 'text', width: 150 },
        { headerName: 'Version app', field: 'appVersion', sortable: true, filterable: true, dataType: 'text', width: 130 },
        {
            headerName: 'Dernier signal',
            field: 'lastSeen',
            sortable: true,
            filterable: false,
            dataType: 'text',
            width: 150,
            description: 'Temps écoulé depuis le dernier heartbeat du PDA',
        },
    ])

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

    return { rows, meta, columns, loading, errorMessage, statusFilter, autoRefresh, load, startTimer }
}
