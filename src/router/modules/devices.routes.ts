import type { RouteRecordRaw } from 'vue-router'

export const devicesRoutes: RouteRecordRaw[] = [
    {
        path: '/devices',
        name: 'device-status',
        component: () => import(/* webpackChunkName: "device-status" */ '@/views/Devices/DeviceStatus.vue'),
        meta: { requiresAuth: true },
    },
]
