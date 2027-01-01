<template>
    <div class="min-h-screen bg-slate-50 dark:bg-slate-900 p-4 md:p-8">
        <!-- En-tête -->
        <header class="flex items-start justify-between flex-wrap gap-4 mb-6">
            <div>
                <p class="text-xs font-semibold uppercase tracking-wide text-primary-600 dark:text-primary-400 mb-1">
                    Comptages par magasin
                </p>
                <h1 class="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white">Clôture et import des comptages</h1>
                <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    {{ reference }}<template v-if="currentWarehouse"> · {{ currentWarehouse.warehouse_name }}</template> · clôturez plusieurs jobs en une fois, ou ouvrez un job pour importer son fichier PDA.
                </p>
            </div>
            <Button variant="secondary" size="sm" @click="goBack">
                <MdiIcon name="mdi-arrow-left" size="sm" class="mr-1" />
                Retour au détail
            </Button>
        </header>

        <Alert v-if="loadError" type="error" title="Chargement impossible" :message="loadError" class="mb-4" />

        <!-- Magasin : les jobs et la clôture sont toujours limités à un seul magasin -->
        <div v-if="warehouses.length" class="mb-6 flex items-center flex-wrap gap-3">
            <label for="manual-counting-warehouse" class="text-sm font-semibold text-slate-700 dark:text-slate-200">Magasin</label>
            <select
                id="manual-counting-warehouse"
                :value="currentWarehouse?.reference ?? ''"
                class="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100"
                :disabled="bulkClosing"
                @change="onWarehouseChange"
            >
                <option value="" disabled>Choisissez un magasin…</option>
                <option v-for="w in warehouses" :key="w.id" :value="w.reference">{{ w.warehouse_name }}</option>
            </select>
            <span v-if="currentWarehouse && !jobsLoading" class="text-sm text-slate-500 dark:text-slate-400">
                {{ closedJobs }} / {{ jobs.length }} job(s) terminé(s)
            </span>
        </div>

        <div v-if="currentWarehouse" class="mb-6 flex gap-2">
            <Button :variant="mode === 'bulk' ? 'primary' : 'secondary'" size="sm" data-test="mode-bulk" :disabled="bulkClosing" @click="mode = 'bulk'">
                Plusieurs jobs
            </Button>
            <Button :variant="mode === 'single' ? 'primary' : 'secondary'" size="sm" data-test="mode-single" :disabled="bulkClosing" @click="openSingle">
                Un seul job
            </Button>
        </div>

        <template v-if="currentWarehouse && mode === 'bulk'">
            <p v-if="jobsLoading && jobs.length === 0" class="py-8 text-center text-sm text-slate-500">Chargement des jobs…</p>
            <BulkCountingClose
                v-else-if="inventoryId"
                :key="currentWarehouse.id"
                :inventory-id="inventoryId"
                :warehouse-name="currentWarehouse.warehouse_name"
                :jobs="jobs"
                :personnes="personnes"
                @busy="bulkClosing = $event"
                @closed="loadJobs"
            />
        </template>

        <div v-else-if="currentWarehouse" class="grid gap-6 lg:grid-cols-[340px_1fr]">
            <!-- 1. Job + comptage -->
            <aside class="rounded-2xl bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700 p-4 h-fit lg:sticky lg:top-4">
                <h2 class="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3">1. Job et comptage</h2>
                <input
                    v-model="jobSearch"
                    type="search"
                    placeholder="Rechercher un job…"
                    class="w-full mb-3 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100"
                />
                <div v-if="jobsLoading" class="py-8 text-center text-sm text-slate-500">Chargement des jobs…</div>
                <ul v-else class="max-h-[60vh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700 -mx-1">
                    <li v-for="job in visibleJobs" :key="job.job_id" class="px-1 py-2">
                        <p class="text-sm font-semibold text-slate-900 dark:text-white mb-1.5">{{ job.job_reference }}</p>
                        <div class="flex flex-wrap gap-1.5">
                            <button
                                v-for="a in job.assignments"
                                :key="a.assignment_id"
                                type="button"
                                class="rounded-lg px-2.5 py-1 text-xs font-medium ring-1 transition-colors"
                                :class="a.assignment_id === selectedAssignmentId
                                    ? 'bg-primary-600 text-white ring-primary-600'
                                    : 'bg-slate-50 dark:bg-slate-700 text-slate-700 dark:text-slate-200 ring-slate-200 dark:ring-slate-600 hover:ring-primary-400'"
                                @click="selectAssignment(a.assignment_id)"
                            >
                                {{ countingLabel(a.counting_order) }}
                                <span class="opacity-75">· {{ a.status }}</span>
                            </button>
                        </div>
                    </li>
                    <li v-if="visibleJobs.length === 0" class="py-8 text-center text-sm text-slate-500">Aucun job.</li>
                </ul>
            </aside>

            <main class="space-y-6 min-w-0">
                <div v-if="!selectedAssignmentId" class="rounded-2xl bg-white dark:bg-slate-800 shadow-sm px-6 py-16 text-center">
                    <MdiIcon name="mdi-gesture-tap" size="lg" class="text-slate-400 mb-2" />
                    <p class="font-semibold text-slate-800 dark:text-slate-100">Choisissez un job et un comptage</p>
                </div>

                <template v-else-if="context">
                    <!-- Résumé -->
                    <section class="rounded-2xl bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700 p-5">
                        <div class="flex items-start justify-between flex-wrap gap-3">
                            <div>
                                <h2 class="text-lg font-bold text-slate-900 dark:text-white">
                                    {{ context.job_reference }} · {{ countingLabel(context.counting_order) }}
                                </h2>
                                <p class="text-sm text-slate-500 dark:text-slate-400">
                                    Équipe {{ context.team || '-' }} · {{ context.count_mode }} ·
                                    {{ context.counting_details_total }} saisie(s) enregistrée(s)
                                </p>
                            </div>
                            <span
                                class="rounded-full px-3 py-1 text-xs font-semibold"
                                :class="closed ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'"
                            >
                                {{ context.assignment_status }}
                            </span>
                        </div>
                        <div class="mt-4">
                            <div class="flex justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
                                <span>Emplacements terminés</span>
                                <span>{{ context.locations_terminated }} / {{ context.locations_total }}</span>
                            </div>
                            <div class="h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                                <div class="h-full bg-emerald-500 transition-all" :style="{ width: `${progress}%` }" />
                            </div>
                        </div>
                    </section>

                    <!-- 2. Import -->
                    <section class="rounded-2xl bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700 p-5">
                        <h2 class="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3">2. Fichier Excel exporté par le PDA</h2>
                        <label
                            class="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center cursor-pointer transition-colors"
                            :class="[
                                dragging ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20' : 'border-slate-200 dark:border-slate-600 hover:border-primary-400',
                                closed ? 'opacity-50 pointer-events-none' : ''
                            ]"
                            @dragover.prevent="dragging = true"
                            @dragleave.prevent="dragging = false"
                            @drop.prevent="onDrop"
                        >
                            <MdiIcon name="mdi-microsoft-excel" size="lg" class="text-emerald-600" />
                            <span class="text-sm font-medium text-slate-800 dark:text-slate-100">
                                {{ file ? file.name : 'Glissez le fichier ici ou cliquez pour choisir' }}
                            </span>
                            <span class="text-xs text-slate-500 dark:text-slate-400">
                                Fichier « JOB-xxxx_Cn_date.xlsx » exporté par le PDA (Job, Comptage, Emplacement,
                                Code interne, Quantité). Mise à jour par emplacement + article.
                            </span>
                            <input type="file" accept=".xlsx" class="hidden" :disabled="closed" @change="onFileChange" />
                        </label>
                        <div class="flex justify-end mt-3">
                            <Button variant="primary" size="sm" :disabled="!file || importing || closed" @click="runImport">
                                <MdiIcon name="mdi-upload" size="sm" class="mr-1" />
                                {{ importing ? 'Import…' : 'Importer' }}
                            </Button>
                        </div>

                        <div v-if="importResult" class="mt-4">
                            <Alert
                                v-if="importResult.success"
                                type="success"
                                title="Import terminé"
                                :message="`${importResult.rows_read} ligne(s) lue(s) : ${importResult.created} créée(s), ${importResult.updated} mise(s) à jour. Les emplacements restent à marquer.`"
                            />
                            <Alert
                                v-else
                                type="error"
                                title="Import refusé : rien n'a été enregistré"
                                :message="`${importResult.errors.length} ligne(s) en erreur à corriger dans le fichier.`"
                            />
                            <ul
                                v-if="importResult.errors.length || importResult.warnings.length"
                                class="mt-3 max-h-56 overflow-y-auto space-y-1 text-sm"
                            >
                                <li v-for="(e, i) in importResult.errors" :key="`e${i}`" class="rounded-lg bg-red-50 dark:bg-red-900/20 px-3 py-1.5 text-red-700 dark:text-red-300">{{ e }}</li>
                                <li v-for="(w, i) in importResult.warnings" :key="`w${i}`" class="rounded-lg bg-amber-50 dark:bg-amber-900/20 px-3 py-1.5 text-amber-800 dark:text-amber-300">{{ w }}</li>
                            </ul>
                        </div>
                    </section>

                    <!-- 3. Emplacements -->
                    <section class="rounded-2xl bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700 p-5">
                        <div class="flex items-center justify-between flex-wrap gap-3 mb-3">
                            <h2 class="text-sm font-semibold text-slate-700 dark:text-slate-200">3. Emplacements</h2>
                            <div class="flex gap-2">
                                <Button variant="secondary" size="sm" :disabled="closed || selectedLocations.length === 0 || marking" @click="markSelected">
                                    Marquer terminés ({{ selectedLocations.length }})
                                </Button>
                                <Button variant="secondary" size="sm" :disabled="closed || allTerminated || marking" @click="markAll">
                                    Tout marquer terminé
                                </Button>
                            </div>
                        </div>
                        <div class="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                            <label
                                v-for="loc in context.locations"
                                :key="loc.job_detail_id"
                                class="flex items-center gap-3 rounded-xl border px-3 py-2.5"
                                :class="loc.status === 'TERMINE'
                                    ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/50 dark:bg-emerald-900/10'
                                    : 'border-slate-200 dark:border-slate-700 hover:border-primary-300 cursor-pointer'"
                            >
                                <input
                                    v-if="loc.status !== 'TERMINE'"
                                    v-model="selectedLocations"
                                    type="checkbox"
                                    :value="loc.job_detail_id"
                                    :disabled="closed"
                                />
                                <MdiIcon v-else name="mdi-check-circle" size="sm" class="text-emerald-600" />
                                <div class="min-w-0 flex-1">
                                    <p class="text-sm font-semibold text-slate-900 dark:text-white truncate">{{ loc.location_reference }}</p>
                                    <p class="text-xs text-slate-500 dark:text-slate-400">
                                        {{ loc.status }} · {{ loc.counting_details_count }} saisie(s)
                                    </p>
                                </div>
                            </label>
                        </div>
                    </section>

                    <!-- 4. Clôture -->
                    <section class="rounded-2xl bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700 p-5">
                        <h2 class="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">4. Clôturer le comptage</h2>
                        <p class="text-xs text-slate-500 dark:text-slate-400 mb-3">
                            Possible quand tous les emplacements sont terminés. Choisissez 1 ou 2 personnes de l'équipe.
                        </p>
                        <div v-if="closed" class="text-sm font-medium text-emerald-700 dark:text-emerald-300">Comptage clôturé.</div>
                        <template v-else>
                            <div class="flex flex-wrap gap-2 mb-3 max-h-40 overflow-y-auto">
                                <button
                                    v-for="p in personnes"
                                    :key="p.id"
                                    type="button"
                                    class="rounded-full px-3 py-1 text-xs font-medium ring-1 transition-colors"
                                    :class="selectedPersonnes.includes(p.id)
                                        ? 'bg-primary-600 text-white ring-primary-600'
                                        : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 ring-slate-200 dark:ring-slate-600'"
                                    :disabled="!selectedPersonnes.includes(p.id) && selectedPersonnes.length >= 2"
                                    @click="togglePersonne(p.id)"
                                >
                                    {{ p.full_name || p.numero }}
                                </button>
                                <span v-if="personnes.length === 0" class="text-sm text-slate-500">Aucune personne enregistrée.</span>
                            </div>
                            <Button variant="primary" size="sm" :disabled="!canClose || closing" @click="runClose">
                                <MdiIcon name="mdi-lock-check-outline" size="sm" class="mr-1" />
                                {{ closing ? 'Clôture…' : 'Clôturer le comptage' }}
                            </Button>
                            <p v-if="!context.can_close" class="mt-2 text-xs text-amber-700 dark:text-amber-300">
                                {{ context.locations_total - context.locations_terminated }} emplacement(s) encore à terminer.
                            </p>
                        </template>
                    </section>
                </template>

                <div v-else class="rounded-2xl bg-white dark:bg-slate-800 shadow-sm px-6 py-16 text-center text-slate-500">
                    Chargement du comptage…
                </div>
            </main>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Alert, Button } from '@SMATCH-Digital-dev/vue-system-design'
import MdiIcon from '@/components/MdiIcon.vue'
import BulkCountingClose from '@/components/ManualCounting/BulkCountingClose.vue'
import { alertService } from '@/services/alertService'
import { logger } from '@/services/loggerService'
import { useInventoryStore } from '@/stores/inventory'
import type { InventoryWarehouseDetails } from '@/models/Inventory'
import {
    ManualCountingService,
    type ManualCountingContext,
    type ManualCountingImportResult,
    type ManualCountingJob,
    type Personne
} from '@/services/ManualCountingService'
import { canSubmitClose, closedJobsCount, countingLabel, filterJobs, findWarehouse, isClosed, progressPercent } from '@/utils/manualCounting'

const props = defineProps<{ reference: string; warehouse?: string }>()
const router = useRouter()
const inventoryStore = useInventoryStore()

const inventoryId = ref<number | null>(null)
/** Plusieurs jobs (clôture groupée) ou un seul job (import PDA, emplacements, clôture) */
const mode = ref<'bulk' | 'single'>('bulk')
const bulkClosing = ref(false)
const warehouses = ref<InventoryWarehouseDetails[]>([])
const loadError = ref<string | null>(null)
const jobs = ref<ManualCountingJob[]>([])
const jobsLoading = ref(true)
const jobSearch = ref('')
const selectedAssignmentId = ref<number | null>(null)
const context = ref<ManualCountingContext | null>(null)
const personnes = ref<Personne[]>([])
const selectedPersonnes = ref<number[]>([])
const selectedLocations = ref<number[]>([])

const file = ref<File | null>(null)
const dragging = ref(false)
const importing = ref(false)
const importResult = ref<ManualCountingImportResult | null>(null)
const marking = ref(false)
const closing = ref(false)

const currentWarehouse = computed(() => findWarehouse(warehouses.value, props.warehouse))
const closedJobs = computed(() => closedJobsCount(jobs.value))
const visibleJobs = computed(() => filterJobs(jobs.value, jobSearch.value))
const progress = computed(() => progressPercent(context.value))
const closed = computed(() => isClosed(context.value))
const allTerminated = computed(() => !!context.value && context.value.locations_terminated === context.value.locations_total)
const canClose = computed(() => canSubmitClose(context.value, selectedPersonnes.value))

const errorText = (error: any, fallback: string) => error?.response?.data?.message || error?.message || fallback

async function loadJobs() {
    const warehouseId = currentWarehouse.value?.id
    if (!inventoryId.value || !warehouseId) return
    // Réponse ignorée si l'utilisateur a changé de magasin entre-temps
    const isStale = () => currentWarehouse.value?.id !== warehouseId
    jobsLoading.value = true
    try {
        const loaded = await ManualCountingService.listJobs(inventoryId.value, warehouseId)
        if (!isStale()) jobs.value = loaded
    } catch (error) {
        if (isStale()) return
        logger.error('Saisie manuelle : chargement des jobs', error)
        loadError.value = errorText(error, 'Impossible de charger les jobs')
    } finally {
        if (!isStale()) jobsLoading.value = false
    }
}

/** Relit le comptage déjà ouvert : la clôture groupée a pu le modifier */
function openSingle() {
    mode.value = 'single'
    void loadContext()
}

function openWarehouse(warehouseReference: string, replace = false) {
    const target = {
        name: 'inventory-manual-counting-warehouse',
        params: { reference: props.reference, warehouse: warehouseReference },
    }
    return replace ? router.replace(target) : router.push(target)
}

function onWarehouseChange(event: Event) {
    void openWarehouse((event.target as HTMLSelectElement).value)
}

/** Repart de zéro pour le magasin de l'URL : aucune sélection d'un autre magasin ne reste active */
async function showWarehouse() {
    loadError.value = null
    jobs.value = []
    jobSearch.value = ''
    selectedAssignmentId.value = null
    context.value = null
    importResult.value = null
    file.value = null
    selectedPersonnes.value = []
    selectedLocations.value = []
    if (currentWarehouse.value) {
        await loadJobs()
    } else if (props.warehouse) {
        loadError.value = `Le magasin « ${props.warehouse} » ne fait pas partie de cet inventaire.`
    } else if (warehouses.value.length === 1) {
        await openWarehouse(warehouses.value[0].reference, true)
    }
}

async function loadContext() {
    if (!inventoryId.value || !selectedAssignmentId.value) return
    const assignmentId = selectedAssignmentId.value
    try {
        const loaded = await ManualCountingService.getContext(inventoryId.value, assignmentId)
        if (selectedAssignmentId.value !== assignmentId) return
        context.value = loaded
        selectedLocations.value = []
    } catch (error) {
        await alertService.error({ text: errorText(error, 'Impossible de charger le comptage') })
    }
}

async function selectAssignment(id: number) {
    selectedAssignmentId.value = id
    context.value = null
    importResult.value = null
    file.value = null
    selectedPersonnes.value = []
    await loadContext()
}

function onFileChange(event: Event) {
    const input = event.target as HTMLInputElement
    file.value = input.files?.[0] ?? null
    importResult.value = null
    input.value = ''
}

function onDrop(event: DragEvent) {
    dragging.value = false
    const dropped = event.dataTransfer?.files?.[0]
    if (dropped) {
        file.value = dropped
        importResult.value = null
    }
}

async function runImport() {
    if (!file.value || !inventoryId.value || !selectedAssignmentId.value) return
    importing.value = true
    try {
        importResult.value = await ManualCountingService.importFile(inventoryId.value, selectedAssignmentId.value, file.value)
        if (importResult.value.success) {
            file.value = null
            await loadContext()
        }
    } catch (error) {
        await alertService.error({ title: "Erreur d'import", text: errorText(error, "Erreur pendant l'import") })
    } finally {
        importing.value = false
    }
}

async function mark(ids: number[] | 'all') {
    if (!inventoryId.value || !selectedAssignmentId.value) return
    marking.value = true
    try {
        await ManualCountingService.terminateLocations(inventoryId.value, selectedAssignmentId.value, ids)
        await loadContext()
    } catch (error) {
        await alertService.error({ text: errorText(error, 'Impossible de marquer les emplacements') })
    } finally {
        marking.value = false
    }
}

const markSelected = () => mark(selectedLocations.value)
const markAll = () => mark('all')

function togglePersonne(id: number) {
    selectedPersonnes.value = selectedPersonnes.value.includes(id)
        ? selectedPersonnes.value.filter((p) => p !== id)
        : [...selectedPersonnes.value, id].slice(0, 2)
}

async function runClose() {
    if (!inventoryId.value || !selectedAssignmentId.value || !canClose.value) return
    closing.value = true
    try {
        await ManualCountingService.close(inventoryId.value, selectedAssignmentId.value, selectedPersonnes.value)
        await alertService.success({ text: 'Comptage clôturé.' })
        await Promise.all([loadContext(), loadJobs()])
    } catch (error) {
        await alertService.error({ title: 'Clôture impossible', text: errorText(error, 'Erreur pendant la clôture') })
    } finally {
        closing.value = false
    }
}

function goBack() {
    void router.push({ name: 'inventory-detail', params: { reference: props.reference } })
}

watch(() => props.warehouse, () => {
    if (inventoryId.value) void showWarehouse()
})

onMounted(async () => {
    try {
        const inventory = await inventoryStore.fetchInventoryByReference(props.reference)
        if (!inventory) throw new Error(`Inventaire « ${props.reference} » introuvable`)
        inventoryId.value = Number(inventory.id)
        warehouses.value = inventory.warehouses ?? []
    } catch (error) {
        loadError.value = errorText(error, "Impossible de charger l'inventaire")
        jobsLoading.value = false
        return
    }
    await showWarehouse()
    try {
        personnes.value = await ManualCountingService.listPersonnes()
    } catch (error) {
        logger.warn('Saisie manuelle : personnes indisponibles', error)
    }
})
</script>
