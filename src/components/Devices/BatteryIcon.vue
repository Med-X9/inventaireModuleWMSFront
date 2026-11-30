<template>
    <svg
        :width="width"
        :height="height"
        viewBox="0 0 48 24"
        role="img"
        :aria-label="ariaLabel"
        class="shrink-0"
    >
        <title>{{ ariaLabel }}</title>
        <!-- Corps -->
        <rect x="1" y="2" width="40" height="20" rx="4" fill="none" stroke="currentColor" stroke-width="2" class="text-slate-400 dark:text-slate-500" />
        <!-- Borne -->
        <rect x="42" y="8" width="4" height="8" rx="1.5" fill="currentColor" class="text-slate-400 dark:text-slate-500" />
        <!-- Niveau -->
        <rect
            x="4"
            y="5"
            :width="fillWidth"
            height="14"
            rx="2"
            :class="fillClass"
            fill="currentColor"
        />
        <!-- Inconnu -->
        <text v-if="tone === 'unknown'" x="21" y="16.5" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor" class="text-slate-400">?</text>
        <!-- Éclair : en charge -->
        <path
            v-if="charging"
            d="M23 3 L14 13.5 H20.5 L17.5 21 L27 10 H20.5 Z"
            fill="#fff"
            stroke="#0f172a"
            stroke-width="1.2"
            stroke-linejoin="round"
        />
    </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { batteryFillPercent, batteryTone } from '@/utils/deviceStatusFormat'

const props = withDefaults(defineProps<{ level: number | null; charging?: boolean; width?: number; height?: number }>(), {
    charging: false,
    width: 48,
    height: 24,
})

const tone = computed(() => batteryTone(props.level))
/** 34 px de remplissage maximum à l'intérieur du corps */
const fillWidth = computed(() => (34 * batteryFillPercent(props.level)) / 100)
const fillClass = computed(() => ({
    good: 'text-emerald-500',
    medium: 'text-amber-500',
    low: 'text-red-500',
    unknown: 'text-transparent',
}[tone.value]))
const ariaLabel = computed(() => {
    if (tone.value === 'unknown') return props.charging ? 'Batterie inconnue, en charge' : 'Batterie inconnue'
    return `Batterie ${batteryFillPercent(props.level)} %${props.charging ? ', en charge' : ''}`
})
</script>
