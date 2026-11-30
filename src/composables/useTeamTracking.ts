/**
 * Page « Suivi par équipe » : jobs de chaque équipe mobile avec leur statut.
 *
 * API : GET …/inventory/<id>/warehouse/<id>/teams-tracking/
 */
import { computed, ref } from 'vue'
import type { DataTableColumn } from '@SMATCH-Digital-dev/vue-system-design'
import axiosInstance from '@/utils/axiosConfig'
import { logger } from '@/services/loggerService'
import { useInventoryStore } from '@/stores/inventory'
import { formatDuration, formatJobDuration } from '@/utils/durationFormat'

interface TeamJobApi {
    job_id: number
    job_reference: string
    counting_order: number | null
    status: 'EN ATTENTE' | 'ENTAME' | 'TERMINE' | 'BLOQUE'
    entame_date?: string | null
    termine_date?: string | null
    /** Secondes entre entame et fin (jusqu'à maintenant si en cours), null si non entamé */
    duration_seconds?: number | null
    duration_in_progress?: boolean
}

interface TeamApi {
    session_id: number
    team: string
    team_name: string | null
    jobs: TeamJobApi[]
    jobs_en_attente: number
    jobs_entame: number
    jobs_termine: number
    jobs_bloque: number
    jobs_total: number
    total_duration_seconds?: number | null
    average_duration_seconds?: number | null
}

export interface TeamTrackingRow {
    id: string
    sessionId: number
    team: string
    /** Lignes brutes (job, comptage, statut) pour la réaffectation */
    rawJobs: TeamJobApi[]
    jobs: Array<Record<string, any>>
    jobsEnAttente: number
    jobsEntame: number
    jobsTermine: number
    jobsBloque: number
    tempsTotal: string
    tempsMoyen: string
}

const MARK = '●'
const formatDateTime = (iso: string | null | undefined) =>
    iso ? new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-'
const countingLabel = (order: number | null) => (order === 1 ? '1er' : order ? `${order}e` : '-')

export function useTeamTracking(inventoryReference: string, warehouseParam: string) {
    const inventoryStore = useInventoryStore()
    const rows = ref<TeamTrackingRow[]>([])
    const loading = ref(true)
    const errorMessage = ref<string | null>(null)
    const warehouseLabel = ref('')

    const columns = computed<DataTableColumn[]>(() => [
        {
            headerName: 'Équipe',
            field: 'team',
            sortable: true,
            filterable: true,
            dataType: 'text',
            width: 200
        },
        {
            headerName: 'Jobs',
            field: 'jobs',
            sortable: false,
            filterable: false,
            dataType: 'text',
            width: 220,
            description: 'Jobs de l’équipe et statut par comptage',
            nestedData: {
                key: 'jobs',
                displayKey: 'job',
                countSuffix: 'jobs',
                expandable: true,
                showCount: true,
                title: 'Jobs de l’équipe',
                columns: [
                    { field: 'job', headerName: 'Job', sortable: true, filterable: true, width: 130 },
                    { field: 'comptage', headerName: 'Comptage', sortable: true, filterable: true, width: 110 },
                    { field: 'enAttente', headerName: 'EN ATTENTE', sortable: true, filterable: false, width: 120 },
                    { field: 'entame', headerName: 'ENTAME', sortable: true, filterable: false, width: 110 },
                    { field: 'termine', headerName: 'TERMINE', sortable: true, filterable: false, width: 110 },
                    { field: 'bloque', headerName: 'BLOQUE', sortable: true, filterable: false, width: 110 },
                    { field: 'debut', headerName: 'Entamé à', sortable: true, filterable: false, width: 140 },
                    { field: 'fin', headerName: 'Terminé à', sortable: true, filterable: false, width: 140 },
                    { field: 'tempsPasse', headerName: 'Temps passé', sortable: true, filterable: false, width: 170 }
                ]
            }
        } as any,
        { headerName: 'Jobs en attente', field: 'jobsEnAttente', sortable: true, filterable: true, dataType: 'number', width: 150 },
        { headerName: 'Jobs entamés', field: 'jobsEntame', sortable: true, filterable: true, dataType: 'number', width: 150 },
        { headerName: 'Jobs terminés', field: 'jobsTermine', sortable: true, filterable: true, dataType: 'number', width: 150 },
        { headerName: 'Jobs bloqués', field: 'jobsBloque', sortable: true, filterable: true, dataType: 'number', width: 150 },
        {
            headerName: 'Temps total',
            field: 'tempsTotal',
            sortable: true,
            filterable: false,
            dataType: 'text',
            width: 150,
            description: 'Somme des temps entre entame et fin des jobs terminés'
        },
        {
            headerName: 'Temps moyen / job',
            field: 'tempsMoyen',
            sortable: true,
            filterable: false,
            dataType: 'text',
            width: 160,
            description: 'Temps moyen entre entame et fin, jobs terminés'
        }
    ])

    async function load() {
        loading.value = true
        errorMessage.value = null
        try {
            const inventory = await inventoryStore.fetchInventoryByReference(inventoryReference)
            if (!inventory) throw new Error(`Inventaire "${inventoryReference}" introuvable`)
            const inventoryId = Number(inventory.id)

            const warehouses: any[] = Array.isArray((inventory as any).warehouses) ? (inventory as any).warehouses : []
            const match = warehouses.find(
                (w) =>
                    String(w.reference) === warehouseParam ||
                    String(w.id ?? w.warehouse_id) === warehouseParam ||
                    String(w.warehouse_name) === warehouseParam
            )
            if (!match) throw new Error(`Magasin "${warehouseParam}" introuvable dans cet inventaire`)
            const warehouseId = Number(match.id ?? match.warehouse_id)
            warehouseLabel.value = String(match.warehouse_name || match.reference || `Entrepôt ${warehouseId}`)

            const response = await axiosInstance.get(
                `/web/api/inventory/${inventoryId}/warehouse/${warehouseId}/teams-tracking/`
            )
            const teams: TeamApi[] = response.data?.data ?? []
            rows.value = teams.map((t) => ({
                id: `team-${t.session_id}`,
                sessionId: t.session_id,
                rawJobs: t.jobs,
                team: t.team_name ? `${t.team} (${t.team_name})` : t.team,
                jobs: t.jobs.map((j) => ({
                    id: `${t.session_id}-${j.job_id}-${j.counting_order}`,
                    job: j.job_reference,
                    comptage: countingLabel(j.counting_order),
                    enAttente: j.status === 'EN ATTENTE' ? MARK : '',
                    entame: j.status === 'ENTAME' ? MARK : '',
                    termine: j.status === 'TERMINE' ? MARK : '',
                    bloque: j.status === 'BLOQUE' ? MARK : '',
                    debut: formatDateTime(j.entame_date),
                    fin: formatDateTime(j.termine_date),
                    tempsPasse: formatJobDuration(j.duration_seconds, !!j.duration_in_progress)
                })),
                jobsEnAttente: t.jobs_en_attente,
                jobsEntame: t.jobs_entame,
                jobsTermine: t.jobs_termine,
                jobsBloque: t.jobs_bloque,
                tempsTotal: formatDuration(t.total_duration_seconds),
                tempsMoyen: formatDuration(t.average_duration_seconds)
            }))
        } catch (error: any) {
            logger.error('Erreur chargement du suivi par équipe', error)
            rows.value = []
            errorMessage.value = error?.response?.data?.message || error?.message || 'Impossible de charger le suivi par équipe'
        } finally {
            loading.value = false
        }
    }

    return { rows, columns, loading, errorMessage, warehouseLabel, load }
}
