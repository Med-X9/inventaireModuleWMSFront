<template>
    <div class="min-h-screen bg-slate-50 dark:bg-slate-900 p-4 md:p-8 pb-28">
        <!-- En-tête -->
        <header class="flex items-start justify-between flex-wrap gap-4 mb-6">
            <div>
                <p class="text-xs font-semibold uppercase tracking-wide text-primary-600 dark:text-primary-400 mb-1">
                    Impression des fiches
                </p>
                <h1 class="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white">
                    Transfert des comptages
                </h1>
                <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    {{ reference }}<template v-if="warehouseLabel"> · {{ warehouseLabel }}</template>
                </p>
            </div>
            <Button variant="secondary" size="sm" @click="goBack">
                <MdiIcon name="mdi-arrow-left" size="sm" class="mr-1" />
                Retour au suivi
            </Button>
        </header>

        <div v-if="loading" class="rounded-2xl bg-white dark:bg-slate-800 shadow-sm px-6 py-16 text-center text-slate-500 dark:text-slate-400">
            Chargement des jobs…
        </div>
        <Alert v-else-if="errorMessage" type="error" title="Chargement impossible" :message="errorMessage" />
        <div
            v-else-if="options.length === 0"
            class="rounded-2xl bg-white dark:bg-slate-800 shadow-sm px-6 py-16 text-center"
        >
            <MdiIcon name="mdi-check-all" size="lg" class="text-emerald-500 mb-2" />
            <p class="font-semibold text-slate-800 dark:text-slate-100">Tous les comptages sont terminés</p>
            <p class="text-sm text-slate-500 dark:text-slate-400">Aucune fiche à imprimer.</p>
        </div>

        <template v-else>
            <!-- 1. Choix du comptage -->
            <section class="mb-4">
                <h2 class="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">1. Comptage</h2>
                <div class="flex flex-wrap gap-3" role="tablist" aria-label="Comptage">
                    <button
                        v-for="option in options"
                        :key="option.order"
                        type="button"
                        role="tab"
                        :aria-selected="option.order === selectedOrder"
                        class="min-w-[150px] text-left rounded-xl border-2 px-4 py-3 transition-all"
                        :class="option.order === selectedOrder
                            ? 'border-primary-600 bg-primary-50 dark:bg-primary-900/30 shadow-sm'
                            : 'border-transparent bg-white dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 shadow-sm'"
                        @click="selectOrder(option.order)"
                    >
                        <span class="block text-sm font-semibold text-slate-900 dark:text-white">{{ option.label }}</span>
                        <span class="block text-2xl font-extrabold text-slate-900 dark:text-white leading-tight">{{ option.count }}</span>
                        <span class="block text-xs text-slate-500 dark:text-slate-400">job(s) à imprimer</span>
                    </button>
                </div>
            </section>

            <!-- 2. Jobs du comptage -->
            <section class="rounded-2xl bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700 p-4 md:p-6">
                <div class="flex items-center justify-between flex-wrap gap-3 mb-4">
                    <h2 class="text-sm font-semibold text-slate-700 dark:text-slate-200">
                        2. Jobs du {{ selectedLabel }}
                        <span class="font-normal text-slate-500 dark:text-slate-400">— tous sauf terminés</span>
                    </h2>
                    <Button variant="primary" size="sm" :disabled="tableRows.length === 0" @click="exportAll">
                        <MdiIcon name="mdi-file-pdf-box" size="sm" class="mr-1" />
                        Exporter tout ({{ tableRows.length }})
                    </Button>
                </div>

                <!-- Filtre rapide par statut -->
                <div class="flex flex-wrap gap-2 mb-4" aria-label="Filtrer par statut">
                    <button
                        type="button"
                        class="rounded-full px-3 py-1 text-xs font-semibold ring-1 transition-colors"
                        :class="statusFilter === null
                            ? 'bg-slate-900 text-white ring-slate-900 dark:bg-white dark:text-slate-900 dark:ring-white'
                            : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50 dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-600'"
                        @click="setStatusFilter(null)"
                    >
                        Tous · {{ allRowsCount }}
                    </button>
                    <button
                        v-for="item in breakdown"
                        :key="item.status"
                        type="button"
                        class="rounded-full px-3 py-1 text-xs font-semibold ring-1 transition-colors"
                        :class="statusFilter === item.status
                            ? 'ring-2 ring-primary-600 ' + statusBadgeClass(item.status)
                            : statusBadgeClass(item.status) + ' opacity-80 hover:opacity-100'"
                        @click="setStatusFilter(item.status)"
                    >
                        {{ item.status }} · {{ item.count }}
                    </button>
                </div>

                <DataTable
                    :key="tableKey"
                    :columns="columns"
                    :rowDataProp="tableRows"
                    :rowSelection="true"
                    :pagination="true"
                    :pageSizeProp="50"
                    :enableDynamicColumns="false"
                    :enableFiltering="true"
                    :enableGlobalSearch="true"
                    :debounceSearch="250"
                    storageKey="counting_transfer_jobs"
                    exportTitle="Transfert des comptages"
                    @selection-changed="onSelectionChanged"
                />
            </section>
        </template>

        <!-- Barre d'action fixe dès qu'une sélection existe -->
        <transition
            enter-active-class="transition duration-200 ease-out"
            enter-from-class="translate-y-full opacity-0"
            leave-active-class="transition duration-150 ease-in"
            leave-to-class="translate-y-full opacity-0"
        >
            <div
                v-if="selection.length > 0"
                class="fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-800/95 backdrop-blur px-4 md:px-8 py-3"
            >
                <div class="flex items-center justify-between gap-3 flex-wrap max-w-screen-2xl mx-auto">
                    <p class="text-sm text-slate-700 dark:text-slate-200">
                        <span class="font-bold">{{ selection.length }}</span> job(s) sélectionné(s) · {{ selectedLabel }}
                    </p>
                    <div class="flex items-center gap-2">
                        <Button variant="secondary" size="sm" @click="clearSelection">Annuler</Button>
                        <Button variant="primary" size="sm" @click="exportSelection">
                            <MdiIcon name="mdi-file-pdf-box" size="sm" class="mr-1" />
                            Exporter la sélection ({{ selection.length }})
                        </Button>
                    </div>
                </div>
            </div>
        </transition>

        <InventoryJobsPdfExportModal
            v-model="showModal"
            :inventory-id="inventoryId"
            :inventory-reference="reference"
            export-mode="inventory"
            :job-ids="exportJobIds"
            :counting-order="exportOrder"
            :assignment-statuses="NOT_FINISHED_STATUSES"
            :job-statuses="[]"
        />
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Alert, Button, DataTable } from '@SMATCH-Digital-dev/vue-system-design'
import type { DataTableColumn } from '@SMATCH-Digital-dev/vue-system-design'
import MdiIcon from '@/components/MdiIcon.vue'
import InventoryJobsPdfExportModal from '@/components/Inventory/InventoryJobsPdfExportModal.vue'
import { statusBadgeClass, usePdfExportJobs } from '@/composables/usePdfExportJobs'
import {
    NOT_FINISHED_STATUSES,
    countingLabel,
    countingOptions,
    selectedJobIds,
    statusBreakdown,
    tableRowsFor
} from '@/utils/countingTransfer'

const props = defineProps<{ reference: string; warehouse: string }>()

const { inventoryId, warehouseLabel, rows, loading, errorMessage, load, goBack } =
    usePdfExportJobs(props.reference, props.warehouse)

const selectedOrder = ref<number | null>(null)
const statusFilter = ref<string | null>(null)
const selection = ref<number[]>([])
const showModal = ref(false)
const exportOrder = ref<number | null>(null)
const exportJobIds = ref<number[]>([])

const options = computed(() => countingOptions(rows.value))
const selectedLabel = computed(() => (selectedOrder.value != null ? countingLabel(selectedOrder.value) : 'comptage'))
const breakdown = computed(() => statusBreakdown(rows.value, selectedOrder.value))
const allRowsCount = computed(() => breakdown.value.reduce((sum, b) => sum + b.count, 0))
const tableRows = computed(() => tableRowsFor(rows.value, selectedOrder.value, statusFilter.value))
/** Nouveau tableau (sélection vidée) à chaque changement de comptage, de filtre ou « Annuler » */
const tableNonce = ref(0)
const tableKey = computed(() => `${selectedOrder.value ?? 'none'}-${statusFilter.value ?? 'all'}-${tableNonce.value}`)

const STATUS_BADGES = NOT_FINISHED_STATUSES.map((value) => ({
    value,
    class: `inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${statusBadgeClass(value)}`
}))

const columns = computed<DataTableColumn[]>(() => [
    { field: 'job', headerName: 'Job', sortable: true, filterable: true, dataType: 'text', width: 180, icon: 'mdi-briefcase-outline' },
    {
        field: 'status',
        headerName: `Statut du ${selectedLabel.value}`,
        sortable: true,
        filterable: true,
        dataType: 'select',
        width: 180,
        icon: 'mdi-tag-outline',
        badgeStyles: STATUS_BADGES
    },
    { field: 'team', headerName: 'Équipe', sortable: true, filterable: true, dataType: 'text', width: 200, icon: 'mdi-account-group-outline' },
    { field: 'jobStatus', headerName: 'Statut du job', sortable: true, filterable: true, dataType: 'text', width: 160, icon: 'mdi-progress-check' }
])

// Premier comptage disponible par défaut (ou si le comptage choisi n'a plus de jobs)
watch(options, (list) => {
    if (!list.some((o) => o.order === selectedOrder.value)) {
        selectedOrder.value = list[0]?.order ?? null
    }
}, { immediate: true })

// La sélection appartient au tableau courant : vidée quand il change
watch(tableKey, () => {
    selection.value = []
})

function selectOrder(order: number) {
    if (order === selectedOrder.value) return
    statusFilter.value = null
    selectedOrder.value = order
}

function setStatusFilter(status: string | null) {
    statusFilter.value = statusFilter.value === status ? null : status
}

function onSelectionChanged(value: Set<string | number> | Array<{ jobId?: number; _rowId?: number | string }>) {
    // Ne garder que des jobs encore affichés
    const visible = new Set(tableRows.value.map((r) => r.jobId))
    selection.value = selectedJobIds(value).filter((id) => visible.has(id))
}

function clearSelection() {
    // Nouveau tableau = cases décochées ; le watch sur tableKey vide la sélection
    tableNonce.value += 1
}

function openExport(jobIds: number[]) {
    if (selectedOrder.value == null || jobIds.length === 0) return
    exportOrder.value = selectedOrder.value
    exportJobIds.value = jobIds
    showModal.value = true
}

const exportSelection = () => openExport(selection.value)
const exportAll = () => openExport(tableRows.value.map((r) => r.jobId))

onMounted(() => {
    void load()
})
</script>
