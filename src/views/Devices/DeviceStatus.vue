<template>
    <div class="min-h-screen bg-gradient-to-br from-slate-50 to-slate-200 dark:from-slate-900 dark:to-slate-800 p-4 md:p-8">
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-6 md:p-8 mb-6 shadow-lg border border-slate-200 dark:border-slate-700">
            <div class="flex justify-between items-start flex-wrap gap-4">
                <div>
                    <h1 class="text-3xl font-extrabold text-slate-900 dark:text-white mb-1">Supervision des PDA</h1>
                    <p class="text-sm text-slate-600 dark:text-slate-400">
                        État de chaque appareil : hors ligne au-delà de
                        {{ meta?.offline_threshold_seconds ?? 120 }} s sans signal.
                    </p>
                    <p v-if="meta?.generated_at" class="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Mis à jour à {{ formatTime(meta.generated_at) }}
                        <span v-if="autoRefresh"> · rafraîchissement automatique toutes les 30 s</span>
                    </p>
                </div>
                <div class="flex items-center gap-3 flex-wrap">
                    <label class="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
                        <input v-model="autoRefresh" type="checkbox" class="form-checkbox" />
                        Rafraîchissement auto
                    </label>
                    <button
                        type="button"
                        class="px-4 py-2 text-sm font-medium rounded-lg bg-primary text-white hover:opacity-90 disabled:opacity-50"
                        :disabled="loading"
                        @click="load"
                    >
                        Actualiser
                    </button>
                </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
                <button
                    v-for="card in cards"
                    :key="card.value"
                    type="button"
                    :class="[
                        'rounded-xl p-4 text-left border transition-all',
                        statusFilter === card.value
                            ? 'border-primary ring-2 ring-primary/30'
                            : 'border-slate-200 dark:border-slate-700 hover:border-primary/50',
                    ]"
                    :aria-pressed="statusFilter === card.value"
                    @click="statusFilter = card.value"
                >
                    <p class="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{{ card.label }}</p>
                    <p :class="['text-3xl font-extrabold mt-1', card.color]">{{ card.count }}</p>
                </button>
            </div>
        </div>

        <div v-if="errorMessage" class="bg-white dark:bg-slate-800 rounded-2xl shadow-lg px-6 py-8 text-center text-red-600 dark:text-red-400">
            {{ errorMessage }}
        </div>
        <div v-else class="bg-white dark:bg-slate-800 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
            <DataTable
                :columns="columns"
                :rowDataProp="rows"
                :loading="loading"
                :enableDynamicColumns="false"
                :pagination="true"
                storageKey="device_status_table"
                emptyMessage="Aucun PDA n'a encore envoyé de signal"
            />
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { DataTable } from '@SMATCH-Digital-dev/vue-system-design'
import { useDeviceStatus } from '@/composables/useDeviceStatus'
import type { DeviceStatusFilter } from '@/models/Device'

const { rows, meta, columns, loading, errorMessage, statusFilter, autoRefresh, load, startTimer } = useDeviceStatus()

// Compteurs globaux : mémorisés depuis la vue « Tous » pour rester justes quand un filtre est actif
const totals = ref({ all: 0, online: 0, offline: 0 })
watch(meta, (value) => {
    if (value && statusFilter.value === 'all') {
        totals.value = { all: value.total, online: value.online_count, offline: value.offline_count }
    }
})
const cards = computed<Array<{ value: DeviceStatusFilter; label: string; count: number; color: string }>>(() => {
    return [
        { value: 'all', label: 'Tous les PDA', count: totals.value.all, color: 'text-slate-900 dark:text-white' },
        { value: 'online', label: 'En ligne', count: totals.value.online, color: 'text-emerald-600' },
        { value: 'offline', label: 'Hors ligne', count: totals.value.offline, color: 'text-red-600' },
    ]
})

const formatTime = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR')

onMounted(async () => {
    await load()
    startTimer()
})
</script>
