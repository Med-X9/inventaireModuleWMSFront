<template>
    <div class="min-h-screen bg-gradient-to-br from-slate-50 to-slate-200 dark:from-slate-900 dark:to-slate-800 p-8">
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-6 md:p-8 mb-6 shadow-lg border border-slate-200 dark:border-slate-700">
            <div class="flex justify-between items-start flex-wrap gap-4">
                <div>
                    <h1 class="text-3xl font-extrabold text-slate-900 dark:text-white mb-1">
                        Transfert des comptages
                        <span class="text-xl font-semibold text-primary ml-3">{{ reference }}</span>
                    </h1>
                    <p class="text-sm text-slate-600 dark:text-slate-400">
                        Choisissez un comptage, sélectionnez les jobs puis exportez leurs fiches
                        (assignments au statut PRET ou TRANSFERT).
                    </p>
                    <p v-if="warehouseLabel" class="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Entrepôt :
                        <span class="font-semibold text-slate-700 dark:text-slate-200">{{ warehouseLabel }}</span>
                    </p>
                </div>
                <button
                    type="button"
                    class="px-4 py-2 text-sm font-medium rounded-lg bg-slate-200 dark:bg-slate-600 text-slate-800 dark:text-slate-100 hover:opacity-90"
                    @click="goBack"
                >
                    Retour au suivi
                </button>
            </div>
        </div>

        <div v-if="loading" class="bg-white dark:bg-slate-800 rounded-2xl shadow-lg px-6 py-12 text-center text-slate-500 dark:text-slate-400">
            Chargement des jobs…
        </div>
        <div v-else-if="errorMessage" class="bg-white dark:bg-slate-800 rounded-2xl shadow-lg px-6 py-8 text-center text-red-600 dark:text-red-400">
            {{ errorMessage }}
        </div>
        <div v-else-if="countingOptions.length === 0" class="bg-white dark:bg-slate-800 rounded-2xl shadow-lg px-6 py-12 text-center text-slate-500 dark:text-slate-400">
            Aucun comptage à transférer.
        </div>

        <section
            v-else
            class="bg-white dark:bg-slate-800 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 overflow-hidden"
        >
            <!-- Sélecteur de comptage (1er, 2e, 3e… selon les comptages présents) -->
            <div class="flex flex-wrap items-center gap-2 px-6 pt-5" role="tablist" aria-label="Comptage">
                <button
                    v-for="option in countingOptions"
                    :key="option.order"
                    type="button"
                    role="tab"
                    :aria-selected="option.order === selectedOrder"
                    class="px-4 py-2 text-sm font-medium rounded-lg border transition-colors"
                    :class="option.order === selectedOrder
                        ? 'bg-primary-600 text-white border-primary-600'
                        : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-100 border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600'"
                    @click="selectOrder(option.order)"
                >
                    {{ option.label }}
                    <span class="ml-1 opacity-80">({{ option.count }})</span>
                </button>
            </div>

            <!-- Barre d'actions -->
            <div class="flex items-center justify-between flex-wrap gap-3 px-6 py-4 border-b border-slate-200 dark:border-slate-700">
                <div class="flex items-center gap-3 flex-wrap">
                    <input
                        v-model="search"
                        type="search"
                        placeholder="Rechercher un job, une équipe…"
                        class="w-64 max-w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100"
                    />
                    <span class="text-sm text-slate-500 dark:text-slate-400">
                        {{ filteredRows.length }} job(s) · {{ selection.size }} sélectionné(s)
                    </span>
                </div>
                <div class="flex items-center gap-2">
                    <button
                        type="button"
                        class="px-3 py-2 text-sm rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-100 hover:opacity-90 disabled:opacity-50"
                        :disabled="filteredRows.length === 0"
                        @click="toggleAllFiltered"
                    >
                        {{ allFilteredSelected ? 'Tout désélectionner' : `Tout sélectionner (${filteredRows.length})` }}
                    </button>
                    <button
                        type="button"
                        class="px-4 py-2 text-sm font-medium rounded-lg bg-primary-600 text-white hover:opacity-90 disabled:opacity-50"
                        :disabled="selection.size === 0 || selectedOrder == null"
                        @click="openExport"
                    >
                        Exporter le {{ selectedOrder != null ? countingLabel(selectedOrder) : 'comptage' }} ({{ selection.size }})
                    </button>
                </div>
            </div>

            <div class="overflow-x-auto">
                <table class="min-w-full text-sm">
                    <thead class="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                        <tr>
                            <th class="px-4 py-3 w-10">
                                <input
                                    type="checkbox"
                                    aria-label="Sélectionner la page"
                                    :checked="pageAllSelected"
                                    :disabled="pageRows.length === 0"
                                    @change="togglePage"
                                />
                            </th>
                            <th class="px-4 py-3 text-left font-semibold">Job</th>
                            <th class="px-4 py-3 text-left font-semibold">Statut du job</th>
                            <th class="px-4 py-3 text-left font-semibold">Statut du comptage</th>
                            <th class="px-4 py-3 text-left font-semibold">Équipe</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-700">
                        <tr
                            v-for="row in pageRows"
                            :key="row.jobId"
                            class="hover:bg-slate-50 dark:hover:bg-slate-700/40 cursor-pointer"
                            @click="toggleRow(row.jobId)"
                        >
                            <td class="px-4 py-3">
                                <input
                                    type="checkbox"
                                    :checked="selection.has(row.jobId)"
                                    @click.stop
                                    @change="toggleRow(row.jobId)"
                                />
                            </td>
                            <td class="px-4 py-3 font-medium text-slate-900 dark:text-white">{{ row.jobReference }}</td>
                            <td class="px-4 py-3 text-slate-600 dark:text-slate-300">{{ row.jobStatus || '-' }}</td>
                            <td class="px-4 py-3">
                                <span
                                    class="inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset"
                                    :class="statusBadgeClass(assignmentOf(row).status)"
                                >
                                    {{ assignmentOf(row).status }}
                                </span>
                            </td>
                            <td class="px-4 py-3 text-slate-600 dark:text-slate-300">{{ assignmentOf(row).team || '-' }}</td>
                        </tr>
                        <tr v-if="pageRows.length === 0">
                            <td colspan="5" class="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                                Aucun job ne correspond à la recherche.
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <!-- Pagination -->
            <div
                v-if="pagination.pages > 1"
                class="flex items-center justify-between gap-3 px-6 py-3 border-t border-slate-200 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-300"
            >
                <span>Page {{ pagination.page }} / {{ pagination.pages }}</span>
                <div class="flex items-center gap-2">
                    <button
                        type="button"
                        class="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 disabled:opacity-50"
                        :disabled="pagination.page <= 1"
                        @click="page = pagination.page - 1"
                    >
                        Précédent
                    </button>
                    <button
                        type="button"
                        class="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 disabled:opacity-50"
                        :disabled="pagination.page >= pagination.pages"
                        @click="page = pagination.page + 1"
                    >
                        Suivant
                    </button>
                </div>
            </div>
        </section>

        <InventoryJobsPdfExportModal
            v-model="showModal"
            :inventory-id="inventoryId"
            :inventory-reference="reference"
            export-mode="inventory"
            :job-ids="exportJobIds"
            :counting-order="exportOrder"
        />
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import InventoryJobsPdfExportModal from '@/components/Inventory/InventoryJobsPdfExportModal.vue'
import {
    TRANSFER_STATUSES,
    statusBadgeClass,
    usePdfExportJobs,
    type PdfExportAssignment,
    type PdfExportRow
} from '@/composables/usePdfExportJobs'
import { countingLabel, paginate, transferCountingOptions, transferRowsFor } from '@/utils/countingTransfer'

const PAGE_SIZE = 50

const props = defineProps<{ reference: string; warehouse: string }>()

const { inventoryId, warehouseLabel, rows, loading, errorMessage, load, goBack } =
    usePdfExportJobs(props.reference, props.warehouse)

const selectedOrder = ref<number | null>(null)
const search = ref('')
const page = ref(1)
/** Jobs sélectionnés pour le comptage choisi (vidée au changement de comptage) */
const selection = ref<Set<number>>(new Set())
const showModal = ref(false)
const exportOrder = ref<number | null>(null)
const exportJobIds = ref<number[]>([])

const countingOptions = computed(() => transferCountingOptions(rows.value, TRANSFER_STATUSES))
const filteredRows = computed(() => transferRowsFor(rows.value, selectedOrder.value, TRANSFER_STATUSES, search.value))
const pagination = computed(() => paginate(filteredRows.value, page.value, PAGE_SIZE))
const pageRows = computed(() => pagination.value.items)

const assignmentOf = (row: PdfExportRow): PdfExportAssignment =>
    row.byOrder[selectedOrder.value ?? -1] ?? { status: '-', team: '' }

// Premier comptage disponible sélectionné par défaut (et si le comptage choisi disparaît)
watch(countingOptions, (options) => {
    if (!options.some((o) => o.order === selectedOrder.value)) {
        selectedOrder.value = options[0]?.order ?? null
    }
}, { immediate: true })

watch(search, () => {
    page.value = 1
})

function selectOrder(order: number) {
    if (order === selectedOrder.value) return
    selectedOrder.value = order
    selection.value = new Set()
    search.value = ''
    page.value = 1
}

function toggleRow(jobId: number) {
    const next = new Set(selection.value)
    if (next.has(jobId)) next.delete(jobId)
    else next.add(jobId)
    selection.value = next
}

const pageAllSelected = computed(
    () => pageRows.value.length > 0 && pageRows.value.every((r) => selection.value.has(r.jobId))
)

function togglePage() {
    const next = new Set(selection.value)
    const select = !pageAllSelected.value
    pageRows.value.forEach((r) => (select ? next.add(r.jobId) : next.delete(r.jobId)))
    selection.value = next
}

const allFilteredSelected = computed(
    () => filteredRows.value.length > 0 && filteredRows.value.every((r) => selection.value.has(r.jobId))
)

function toggleAllFiltered() {
    const next = new Set(selection.value)
    const select = !allFilteredSelected.value
    filteredRows.value.forEach((r) => (select ? next.add(r.jobId) : next.delete(r.jobId)))
    selection.value = next
}

function openExport() {
    if (selection.value.size === 0 || selectedOrder.value == null) return
    exportOrder.value = selectedOrder.value
    exportJobIds.value = Array.from(selection.value)
    showModal.value = true
}

onMounted(() => {
    void load()
})
</script>
