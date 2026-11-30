<template>
    <div class="min-h-screen bg-slate-50 dark:bg-slate-900 p-4 md:p-8">
        <!-- En-tête -->
        <header class="flex items-start justify-between flex-wrap gap-4 mb-6">
            <div>
                <p class="text-xs font-semibold uppercase tracking-wide text-primary-600 dark:text-primary-400 mb-1">
                    Supervision
                </p>
                <h1 class="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white">État des PDA</h1>
                <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    Hors ligne au-delà de {{ meta?.offline_threshold_seconds ?? 120 }} s sans signal
                    <template v-if="meta?.generated_at">
                        · mis à jour à {{ formatTime(meta.generated_at) }}
                    </template>
                </p>
            </div>
            <div class="flex items-center gap-2 flex-wrap">
                <Button v-if="returnPath" variant="secondary" size="sm" @click="goBack">
                    <MdiIcon name="mdi-arrow-left" size="sm" class="mr-1" />
                    Retour
                </Button>
                <label class="flex items-center gap-2 rounded-lg bg-white dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-700 dark:text-slate-200 shadow-sm">
                    <input v-model="autoRefresh" type="checkbox" class="form-checkbox" />
                    Auto (30 s)
                </label>
                <Button variant="primary" size="sm" :disabled="loading" @click="load">
                    <MdiIcon name="mdi-refresh" size="sm" class="mr-1" :class="{ 'animate-spin': loading }" />
                    Actualiser
                </Button>
            </div>
        </header>

        <!-- Compteurs (cliquables = filtre) -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
            <button
                v-for="card in counters"
                :key="card.key"
                type="button"
                class="rounded-2xl bg-white dark:bg-slate-800 p-4 text-left shadow-sm border-2 transition-all"
                :class="activeCounter === card.key ? 'border-primary-600' : 'border-transparent hover:border-slate-200 dark:hover:border-slate-700'"
                :aria-pressed="activeCounter === card.key"
                @click="selectCounter(card.key)"
            >
                <div class="flex items-center justify-between">
                    <p class="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{{ card.label }}</p>
                    <span class="h-2.5 w-2.5 rounded-full" :class="card.dot" />
                </div>
                <p class="text-3xl font-extrabold mt-1" :class="card.color">{{ card.count }}</p>
            </button>
        </div>

        <!-- Recherche -->
        <div class="mb-4">
            <input
                v-model="search"
                type="search"
                placeholder="Rechercher un PDA, un utilisateur, un entrepôt…"
                class="w-full md:w-96 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-sm"
            />
        </div>

        <Alert v-if="errorMessage" type="error" title="Chargement impossible" :message="errorMessage" />

        <div v-else-if="loading && rows.length === 0" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            <div v-for="n in 6" :key="n" class="h-72 rounded-2xl bg-white dark:bg-slate-800 shadow-sm animate-pulse" />
        </div>

        <div v-else-if="visibleDevices.length === 0" class="rounded-2xl bg-white dark:bg-slate-800 shadow-sm px-6 py-16 text-center">
            <MdiIcon name="mdi-cellphone-off" size="lg" class="text-slate-400 mb-2" />
            <p class="font-semibold text-slate-800 dark:text-slate-100">Aucun PDA</p>
            <p class="text-sm text-slate-500 dark:text-slate-400">
                {{ rows.length === 0 ? "Aucun PDA n'a encore envoyé de signal." : 'Aucun PDA ne correspond au filtre.' }}
            </p>
        </div>

        <div v-else class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            <DeviceCard v-for="device in visibleDevices" :key="device.id" :device="device" />
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Alert, Button } from '@SMATCH-Digital-dev/vue-system-design'
import MdiIcon from '@/components/MdiIcon.vue'
import DeviceCard from '@/components/Devices/DeviceCard.vue'
import { useDeviceStatus } from '@/composables/useDeviceStatus'
import { batteryTone } from '@/utils/deviceStatusFormat'
import { safeReturnPath } from '@/utils/deviceSupervisionLink'

type CounterKey = 'all' | 'online' | 'offline' | 'low'

const route = useRoute()
const router = useRouter()
const { rows, meta, loading, errorMessage, statusFilter, autoRefresh, load, startTimer } = useDeviceStatus()

const search = ref('')
const lowBatteryOnly = ref(false)
const returnPath = computed(() => safeReturnPath(route.query.from))

// Compteurs globaux mémorisés depuis la vue « Tous » (restent justes avec un filtre actif)
const totals = ref({ all: 0, online: 0, offline: 0, low: 0 })
watch([meta, rows], () => {
    if (meta.value && statusFilter.value === 'all') {
        totals.value = {
            all: meta.value.total,
            online: meta.value.online_count,
            offline: meta.value.offline_count,
            low: rows.value.filter((d) => batteryTone(d.batteryLevel) === 'low').length,
        }
    }
})

const activeCounter = computed<CounterKey>(() => (lowBatteryOnly.value ? 'low' : statusFilter.value))

const counters = computed(() => [
    { key: 'all' as const, label: 'Tous les PDA', count: totals.value.all, color: 'text-slate-900 dark:text-white', dot: 'bg-slate-400' },
    { key: 'online' as const, label: 'En ligne', count: totals.value.online, color: 'text-emerald-600', dot: 'bg-emerald-500' },
    { key: 'offline' as const, label: 'Hors ligne', count: totals.value.offline, color: 'text-red-600', dot: 'bg-red-500' },
    { key: 'low' as const, label: 'Batterie faible', count: totals.value.low, color: 'text-amber-600', dot: 'bg-amber-500' },
])

function selectCounter(key: CounterKey) {
    lowBatteryOnly.value = key === 'low'
    statusFilter.value = key === 'low' ? 'all' : key
}

/** Hors ligne d'abord, puis batterie la plus faible : ce qui demande une action en premier */
const visibleDevices = computed(() => {
    const q = search.value.trim().toLowerCase()
    return rows.value
        .filter((d) => !lowBatteryOnly.value || batteryTone(d.batteryLevel) === 'low')
        .filter((d) => !q || [d.device, d.user, d.warehouse, d.inventory, d.appVersion]
            .some((v) => String(v).toLowerCase().includes(q)))
        .slice()
        .sort((a, b) => {
            if (a.status !== b.status) return a.status === 'offline' ? -1 : 1
            return (a.batteryLevel ?? 101) - (b.batteryLevel ?? 101)
        })
})

const formatTime = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR')

function goBack() {
    if (returnPath.value) void router.push(returnPath.value)
}

onMounted(async () => {
    await load()
    startTimer()
})
</script>
