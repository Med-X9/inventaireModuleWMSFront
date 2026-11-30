<template>
    <article
        class="relative rounded-2xl bg-white dark:bg-slate-800 border shadow-sm p-5 flex flex-col gap-4 transition-shadow hover:shadow-md"
        :class="online ? 'border-emerald-200 dark:border-emerald-900/60' : 'border-red-200 dark:border-red-900/60'"
    >
        <!-- Liseré d'état -->
        <span class="absolute inset-x-0 top-0 h-1 rounded-t-2xl" :class="online ? 'bg-emerald-500' : 'bg-red-500'" aria-hidden="true" />

        <!-- En-tête : téléphone + nom + statut -->
        <header class="flex items-start gap-3">
            <div
                class="flex h-11 w-11 items-center justify-center rounded-xl"
                :class="online ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30' : 'bg-red-50 text-red-600 dark:bg-red-900/30'"
            >
                <!-- Icône PDA -->
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                    <rect x="6" y="2" width="12" height="20" rx="2.5" />
                    <path d="M10 18.5h4" stroke-linecap="round" />
                    <rect x="8.5" y="5" width="7" height="8" rx="1" />
                </svg>
            </div>
            <div class="min-w-0 flex-1">
                <h3 class="truncate text-base font-bold text-slate-900 dark:text-white" :title="device.device">
                    {{ label }}
                </h3>
                <p class="truncate text-xs text-slate-500 dark:text-slate-400" :title="device.deviceId">{{ device.deviceId }}</p>
            </div>
            <span
                class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
                :class="online ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-red-50 text-red-700 dark:bg-red-900/40 dark:text-red-300'"
            >
                <span class="relative flex h-2 w-2">
                    <span v-if="online" class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span class="relative inline-flex h-2 w-2 rounded-full" :class="online ? 'bg-emerald-500' : 'bg-red-500'" />
                </span>
                {{ device.statusLabel }}
            </span>
        </header>

        <!-- Batterie + signal -->
        <div class="grid grid-cols-2 gap-3">
            <div class="rounded-xl bg-slate-50 dark:bg-slate-900/40 px-3 py-2.5 flex items-center gap-3">
                <BatteryIcon :level="device.batteryLevel" :charging="charging" />
                <div class="min-w-0">
                    <p class="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Batterie</p>
                    <p class="text-sm font-bold" :class="batteryTextClass">
                        {{ device.batteryLevel != null ? `${device.batteryLevel} %` : '—' }}
                        <span v-if="charging" class="font-medium text-slate-500 dark:text-slate-400">· charge</span>
                    </p>
                </div>
            </div>
            <div class="rounded-xl bg-slate-50 dark:bg-slate-900/40 px-3 py-2.5 flex items-center gap-3">
                <!-- Signal : barres pleines en ligne, barrées hors ligne -->
                <svg width="28" height="24" viewBox="0 0 28 24" aria-hidden="true" class="shrink-0">
                    <rect x="2" y="16" width="4" height="6" rx="1" :class="online ? 'fill-emerald-500' : 'fill-slate-300 dark:fill-slate-600'" />
                    <rect x="9" y="11" width="4" height="11" rx="1" :class="online ? 'fill-emerald-500' : 'fill-slate-300 dark:fill-slate-600'" />
                    <rect x="16" y="6" width="4" height="16" rx="1" :class="online ? 'fill-emerald-500' : 'fill-slate-300 dark:fill-slate-600'" />
                    <rect x="23" y="1" width="4" height="21" rx="1" :class="online ? 'fill-emerald-500' : 'fill-slate-300 dark:fill-slate-600'" />
                    <path v-if="!online" d="M3 3 L26 22" stroke="#ef4444" stroke-width="2.5" stroke-linecap="round" />
                </svg>
                <div class="min-w-0">
                    <p class="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Dernier signal</p>
                    <p class="text-sm font-bold text-slate-800 dark:text-slate-100 truncate" :title="lastSeenTitle">{{ device.lastSeen }}</p>
                </div>
            </div>
        </div>

        <!-- Utilisateur -->
        <div class="flex items-center gap-3">
            <span class="flex h-9 w-9 items-center justify-center rounded-full bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300 text-xs font-bold">
                {{ userInitials }}
            </span>
            <div class="min-w-0">
                <p class="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Utilisateur</p>
                <p class="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{{ device.user }}</p>
            </div>
        </div>

        <!-- Contexte -->
        <dl class="grid grid-cols-2 gap-x-3 gap-y-2 text-sm border-t border-slate-100 dark:border-slate-700 pt-3">
            <div class="min-w-0">
                <dt class="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Entrepôt</dt>
                <dd class="truncate font-medium text-slate-800 dark:text-slate-100" :title="device.warehouse">{{ device.warehouse }}</dd>
            </div>
            <div class="min-w-0">
                <dt class="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Inventaire</dt>
                <dd class="truncate font-medium text-slate-800 dark:text-slate-100" :title="device.inventory">{{ device.inventory }}</dd>
            </div>
            <div class="min-w-0 col-span-2">
                <dt class="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Version de l'application</dt>
                <dd class="font-medium text-slate-800 dark:text-slate-100">{{ device.appVersion }}</dd>
            </div>
        </dl>
    </article>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import BatteryIcon from '@/components/Devices/BatteryIcon.vue'
import { batteryTone, initials } from '@/utils/deviceStatusFormat'
import type { DeviceStatusRow } from '@/models/Device'

const props = defineProps<{ device: DeviceStatusRow }>()

const online = computed(() => props.device.status === 'online')
const charging = computed(() => props.device.isCharging)
const label = computed(() => props.device.label || props.device.deviceId)
const userInitials = computed(() => initials(props.device.user))
const batteryTextClass = computed(() => ({
    good: 'text-emerald-600 dark:text-emerald-400',
    medium: 'text-amber-600 dark:text-amber-400',
    low: 'text-red-600 dark:text-red-400',
    unknown: 'text-slate-500',
}[batteryTone(props.device.batteryLevel)]))
const lastSeenTitle = computed(() =>
    props.device.lastSeenAt ? new Date(props.device.lastSeenAt).toLocaleString('fr-FR') : ''
)
</script>
