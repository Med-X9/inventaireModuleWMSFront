import { createRouter, createWebHistory, RouteRecordRaw } from 'vue-router'
import { useAppStore } from '@/stores/index'
import appSetting from '@/app-setting'
import { getTokens } from '@/utils/cookieUtils'
import { getUserRoles, hasRequiredRoles } from '@/utils/rbac'
import { canAccessRoute } from '@/constants/roles'
import { inventoryRoutes } from '@/router/modules/inventory.routes'
import { authRoutes } from '@/router/modules/auth.routes'
import { errorRoutes } from '@/router/modules/error.routes'
import { devicesRoutes } from '@/router/modules/devices.routes'

import HomeView from '@/views/index.vue'

const routes: RouteRecordRaw[] = [
    {
        path: '/',
        name: 'home',
        component: HomeView,
        meta: { requiresAuth: true },
    },
    ...inventoryRoutes,
    ...devicesRoutes,
    ...authRoutes,
    ...errorRoutes,
]

const router = createRouter({
    history: createWebHistory(),
    linkExactActiveClass: 'active',
    routes,
    scrollBehavior(to, from, savedPosition) {
        if (savedPosition) {
            return savedPosition
        }
        return { left: 0, top: 0 }
    },
})

router.beforeEach((to, from, next) => {
    const store = useAppStore()

    if (to.meta.layout === 'auth') {
        store.setMainLayout('auth')
    } else {
        store.setMainLayout('app')
    }

    const tokens = getTokens()
    const isAuthenticated = !!tokens?.access

    if (to.matched.some((record) => record.meta.requiresAuth)) {
        if (!isAuthenticated) {
            return next({ name: 'login' })
        }

        const requiredRoles = to.matched
            .map((record) => record.meta.roles as string[] | undefined)
            .filter(Boolean)
            .flat() as string[] | undefined

        if (!hasRequiredRoles(requiredRoles) || !canAccessRoute(to.name as string, getUserRoles())) {
            return next({ name: 'error-403' })
        }

        return next()
    }

    if (isAuthenticated && to.name === 'login') {
        return next({ path: '/' })
    }
    return next()
})

router.afterEach(() => {
    appSetting.changeAnimation()
})

/**
 * Anti multi-clic sur la navigation.
 * Un double clic sur un lien / une action de ligne déclenchait deux router.push vers la
 * même page : le premier était annulé et la page (chargée en lazy) rechargée.
 * Tant qu'une navigation vers la MÊME destination est en cours, les appels suivants
 * réutilisent la promesse en cours au lieu d'en relancer une.
 * Une navigation vers une autre destination reste possible (comportement standard).
 */
type PushArg = Parameters<typeof router.push>[0]
const originalPush = router.push.bind(router)
let pendingNavigation: { fullPath: string; promise: ReturnType<typeof router.push> } | null = null

router.push = (to: PushArg) => {
    let fullPath: string
    try {
        fullPath = router.resolve(to).fullPath
    } catch {
        return originalPush(to) // laisser le routeur remonter l'erreur (route inconnue, param manquant…)
    }
    if (pendingNavigation && pendingNavigation.fullPath === fullPath) {
        return pendingNavigation.promise
    }
    const promise = originalPush(to).finally(() => {
        if (pendingNavigation?.promise === promise) pendingNavigation = null
    })
    pendingNavigation = { fullPath, promise }
    return promise
}

export default router
