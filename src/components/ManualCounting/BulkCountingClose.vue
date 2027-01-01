<template>
    <section class="rounded-2xl bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700 p-5 space-y-5">
        <!-- 1. Comptage -->
        <div>
            <h2 class="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">1. Comptage à clôturer</h2>
            <div class="flex flex-wrap gap-2">
                <button
                    v-for="o in orders"
                    :key="o"
                    type="button"
                    data-test="order"
                    class="rounded-lg px-3 py-1.5 text-sm font-medium ring-1 transition-colors"
                    :class="chipClass(o === order)"
                    :disabled="closing"
                    @click="order = o"
                >
                    {{ countingLabel(o) }} <span class="opacity-75">· {{ openRows(jobs, o).length }} ouvert(s)</span>
                </button>
            </div>
        </div>

        <!-- 2. Jobs -->
        <div>
            <div class="flex items-center justify-between flex-wrap gap-3 mb-2">
                <h2 class="text-sm font-semibold text-slate-700 dark:text-slate-200">2. Jobs ({{ selected.length }} sélectionné(s))</h2>
                <div class="flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" data-test="select-ready" :disabled="closing || readyRows.length === 0" @click="select(readyRows)">
                        Sélectionner les jobs prêts ({{ readyRows.length }})
                    </Button>
                    <Button variant="secondary" size="sm" data-test="select-all" :disabled="closing || visibleRows.length === 0" @click="select(visibleRows)">
                        Tout sélectionner
                    </Button>
                    <Button variant="secondary" size="sm" :disabled="closing || selected.length === 0" @click="selected = []">Effacer</Button>
                </div>
            </div>
            <input
                v-model="search"
                type="search"
                placeholder="Rechercher un job ou une équipe…"
                class="w-full mb-3 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100"
            />
            <ul class="max-h-[50vh] overflow-y-auto grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                <li v-for="row in visibleRows" :key="row.assignmentId">
                    <label class="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-primary-300 px-3 py-2.5 cursor-pointer">
                        <input
                            type="checkbox"
                            :checked="selected.includes(row.assignmentId)"
                            :disabled="closing"
                            @change="toggle(row)"
                        />
                        <span class="min-w-0 flex-1">
                            <span class="block text-sm font-semibold text-slate-900 dark:text-white truncate">{{ row.jobReference }}</span>
                            <span class="block text-xs text-slate-500 dark:text-slate-400">{{ row.team || '-' }} · {{ row.status }}</span>
                        </span>
                        <span class="text-xs font-medium text-right" :class="stateClass(row)">{{ stateLabel(row) }}</span>
                    </label>
                </li>
            </ul>
            <p v-if="visibleRows.length === 0" class="py-6 text-center text-sm text-slate-500">Aucun comptage à clôturer.</p>
        </div>

        <!-- 3. Personnes -->
        <div>
            <h2 class="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">3. Personnes</h2>
            <p class="text-xs text-slate-500 dark:text-slate-400 mb-2">1 ou 2 personnes, enregistrées sur tous les jobs sélectionnés.</p>
            <div class="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                <button
                    v-for="p in personnes"
                    :key="p.id"
                    type="button"
                    data-test="personne"
                    class="rounded-full px-3 py-1 text-xs font-medium ring-1 transition-colors"
                    :class="chipClass(selectedPersonnes.includes(p.id))"
                    :disabled="closing || (!selectedPersonnes.includes(p.id) && selectedPersonnes.length >= 2)"
                    @click="togglePersonne(p.id)"
                >
                    {{ p.full_name || p.numero }}
                </button>
                <span v-if="personnes.length === 0" class="text-sm text-slate-500">Aucune personne enregistrée.</span>
            </div>
        </div>

        <!-- 4. Clôture -->
        <div>
            <h2 class="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">4. Clôturer</h2>
            <label v-if="remainingRows.length" class="flex items-start gap-2 mb-3 text-sm text-amber-800 dark:text-amber-300">
                <input v-model="terminateRemaining" type="checkbox" data-test="terminate" class="mt-0.5" :disabled="closing" />
                <span>
                    Marquer aussi terminés les {{ remainingLocations }} emplacement(s) restant(s) de {{ remainingRows.length }} job(s).
                    Sans cette option, ces jobs ne sont pas clôturés.
                </span>
            </label>
            <Button variant="primary" size="sm" data-test="close" :disabled="!canRun" @click="run">
                <MdiIcon name="mdi-lock-check-outline" size="sm" class="mr-1" />
                {{ closing ? `Clôture ${done} / ${total}…` : `Clôturer ${closableRows.length} job(s)` }}
            </Button>
            <p v-if="checking" class="mt-2 text-xs text-slate-500">Vérification des emplacements…</p>
            <p v-else-if="selected.length > closableRows.length" class="mt-2 text-xs text-amber-700 dark:text-amber-300">
                {{ selected.length - closableRows.length }} job(s) sélectionné(s) ne peuvent pas être clôturés pour l'instant.
            </p>
        </div>

        <!-- Résultat -->
        <div v-if="report" data-test="report">
            <Alert
                :type="report.failures.length ? 'warning' : 'success'"
                title="Clôture groupée"
                :message="`${report.closed} job(s) clôturé(s) pour ce comptage, ${report.failures.length} refusé(s).`"
            />
            <ul v-if="report.failures.length" class="mt-3 max-h-56 overflow-y-auto space-y-1 text-sm">
                <li v-for="f in report.failures" :key="f.job" class="rounded-lg bg-red-50 dark:bg-red-900/20 px-3 py-1.5 text-red-700 dark:text-red-300">
                    {{ f.job }} : {{ f.message }}
                </li>
            </ul>
        </div>
    </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { Alert, Button } from '@SMATCH-Digital-dev/vue-system-design'
import MdiIcon from '@/components/MdiIcon.vue'
import { alertService } from '@/services/alertService'
import { ManualCountingService, type ManualCountingContext, type ManualCountingJob, type Personne } from '@/services/ManualCountingService'
import { bulkState, canBulkClose, countingOrders, openRows, runLimited, type BulkRow } from '@/utils/bulkCountingClose'
import { countingLabel } from '@/utils/manualCounting'

const props = defineProps<{ inventoryId: number; warehouseName: string; jobs: ManualCountingJob[]; personnes: Personne[] }>()
const emit = defineEmits<{ (e: 'busy', value: boolean): void; (e: 'closed'): void }>()

/** Requêtes simultanées pour lire l'avancement : le serveur sert aussi les PDA pendant le comptage */
const READ_CONCURRENCY = 4

const order = ref<number | null>(null)
const search = ref('')
const selected = ref<number[]>([])
const selectedPersonnes = ref<number[]>([])
const terminateRemaining = ref(false)
const contexts = ref<Record<number, ManualCountingContext>>({})
const readErrors = ref<Record<number, boolean>>({})
const pendingReads = ref<number[]>([])
const closing = ref(false)
const done = ref(0)
const total = ref(0)
const report = ref<{ closed: number; failures: { job: string; message: string }[] } | null>(null)
let unmounted = false

const orders = computed(() => countingOrders(props.jobs))
const rows = computed(() => openRows(props.jobs, order.value))
const visibleRows = computed(() => {
    const q = search.value.trim().toLowerCase()
    return q ? rows.value.filter((r) => `${r.jobReference} ${r.team ?? ''}`.toLowerCase().includes(q)) : rows.value
})
const stateOf = (row: BulkRow) => {
    const context = contexts.value[row.assignmentId]
    return context ? bulkState(context) : null
}
const selectedRows = computed(() => rows.value.filter((r) => selected.value.includes(r.assignmentId)))
const readyRows = computed(() => visibleRows.value.filter((r) => stateOf(r) === 'ready'))
const remainingRows = computed(() => selectedRows.value.filter((r) => stateOf(r) === 'remaining'))
const remainingLocations = computed(() =>
    remainingRows.value.reduce((sum, r) => {
        const c = contexts.value[r.assignmentId]
        return sum + c.locations_total - c.locations_terminated
    }, 0)
)
const closableRows = computed(() => selectedRows.value.filter((r) => canBulkClose(contexts.value[r.assignmentId], terminateRemaining.value)))
const checking = computed(() => selected.value.some((id) => pendingReads.value.includes(id)))
const canRun = computed(() => !closing.value && !checking.value && closableRows.value.length > 0 && selectedPersonnes.value.length > 0)

const errorText = (error: unknown, fallback: string) => {
    const e = error as { response?: { data?: { message?: string } }; message?: string }
    return e?.response?.data?.message || e?.message || fallback
}
const chipClass = (active: boolean) =>
    active
        ? 'bg-primary-600 text-white ring-primary-600'
        : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 ring-slate-200 dark:ring-slate-600'

function stateLabel(row: BulkRow): string {
    const context = contexts.value[row.assignmentId]
    if (pendingReads.value.includes(row.assignmentId)) return '…'
    if (readErrors.value[row.assignmentId]) return 'Lecture impossible'
    if (!context) return ''
    const state = bulkState(context)
    if (state === 'ready') return 'Prêt'
    if (state === 'empty') return 'Aucun emplacement'
    if (state === 'closed') return 'Clôturé'
    return `${context.locations_terminated} / ${context.locations_total} empl.`
}
const stateClass = (row: BulkRow) =>
    stateOf(row) === 'ready' ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'

/** Lit l'avancement des comptages pas encore connus */
async function check(targets: BulkRow[]) {
    const ids = targets.map((r) => r.assignmentId).filter((id) => !contexts.value[id] && !pendingReads.value.includes(id))
    if (!ids.length) return
    pendingReads.value = [...pendingReads.value, ...ids]
    await runLimited(ids, READ_CONCURRENCY, async (id) => {
        try {
            contexts.value[id] = await ManualCountingService.getContext(props.inventoryId, id)
            delete readErrors.value[id]
        } catch {
            readErrors.value[id] = true
        } finally {
            pendingReads.value = pendingReads.value.filter((p) => p !== id)
        }
    }, () => unmounted)
}

function select(targets: BulkRow[]) {
    selected.value = [...new Set([...selected.value, ...targets.map((r) => r.assignmentId)])]
    void check(targets)
}

function toggle(row: BulkRow) {
    if (selected.value.includes(row.assignmentId)) selected.value = selected.value.filter((id) => id !== row.assignmentId)
    else select([row])
}

function togglePersonne(id: number) {
    selectedPersonnes.value = selectedPersonnes.value.includes(id)
        ? selectedPersonnes.value.filter((p) => p !== id)
        : [...selectedPersonnes.value, id].slice(0, 2)
}

function confirmationText(targets: BulkRow[]): string {
    const parts = [`${countingLabel(order.value)} de ${targets.length} job(s), magasin ${props.warehouseName}.`]
    const toTerminate = targets.filter((r) => stateOf(r) === 'remaining')
    if (toTerminate.length) parts.push(`${remainingLocations.value} emplacement(s) non terminé(s) seront marqués terminés.`)
    const withoutEntry = targets.filter((r) => !contexts.value[r.assignmentId].counting_details_total).length
    if (withoutEntry) parts.push(`Attention : ${withoutEntry} job(s) sans aucune saisie.`)
    return parts.join(' ')
}

/** Clôture l'un après l'autre : un refus n'arrête pas les jobs suivants */
async function run() {
    if (!canRun.value) return
    const targets = [...closableRows.value]
    const personnesIds = [...selectedPersonnes.value]
    const { isConfirmed } = await alertService.confirm({ title: 'Clôturer les comptages', text: confirmationText(targets) })
    if (!isConfirmed) return

    closing.value = true
    emit('busy', true)
    report.value = null
    done.value = 0
    total.value = targets.length
    const result = { closed: 0, failures: [] as { job: string; message: string }[] }
    await runLimited(targets, 1, async (row) => {
        try {
            if (stateOf(row) === 'remaining') {
                await ManualCountingService.terminateLocations(props.inventoryId, row.assignmentId, 'all')
            }
            await ManualCountingService.close(props.inventoryId, row.assignmentId, personnesIds)
            result.closed++
            selected.value = selected.value.filter((id) => id !== row.assignmentId)
        } catch (error) {
            result.failures.push({ job: row.jobReference, message: errorText(error, 'Erreur pendant la clôture') })
        }
        // Avancement à relire : il a changé, ou n'était plus à jour
        delete contexts.value[row.assignmentId]
        done.value++
    }, () => unmounted)

    report.value = result
    terminateRemaining.value = false
    closing.value = false
    emit('busy', false)
    emit('closed')
    void check(selectedRows.value)
}

// Comptage proposé : le premier qui a encore des jobs ouverts
watch(orders, (list) => {
    if (order.value === null || !list.includes(order.value)) {
        order.value = list.find((o) => openRows(props.jobs, o).length > 0) ?? list[0] ?? null
    }
}, { immediate: true })

// Seuls les comptages commencés sont lus d'office ; les autres le sont quand on les sélectionne
watch(order, () => {
    selected.value = []
    terminateRemaining.value = false
    report.value = null
    void check(rows.value.filter((r) => r.status === 'ENTAME'))
}, { immediate: true })

// Option à recocher si les jobs concernés changent
watch(() => remainingRows.value.map((r) => r.assignmentId).join(), () => {
    if (!closing.value) terminateRemaining.value = false
})

onBeforeUnmount(() => {
    unmounted = true
})
</script>
