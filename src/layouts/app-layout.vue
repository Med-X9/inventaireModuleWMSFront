<template>
    <!--  BEGIN MAIN CONTAINER  -->
    <div class="relative">
        <!-- sidebar menu overlay -->
        <div class="fixed inset-0 bg-[black]/60 z-50 lg:hidden" :class="{ hidden: !store.sidebar }" @click="store.toggleSidebar()"></div>

        <!-- screen loader -->
        <div
            v-show="store.isShowMainLoader"
            class="screen_loader fixed inset-0 bg-[#fafafa] dark:bg-[#060818] z-[60] grid place-content-center animate__animated"
        >
            <svg width="64" height="64" viewBox="0 0 135 135" xmlns="http://www.w3.org/2000/svg" fill="#2353A4">
                <path
                    d="M67.447 58c5.523 0 10-4.477 10-10s-4.477-10-10-10-10 4.477-10 10 4.477 10 10 10zm9.448 9.447c0 5.523 4.477 10 10 10 5.522 0 10-4.477 10-10s-4.478-10-10-10c-5.523 0-10 4.477-10 10zm-9.448 9.448c-5.523 0-10 4.477-10 10 0 5.522 4.477 10 10 10s10-4.478 10-10c0-5.523-4.477-10-10-10zM58 67.447c0-5.523-4.477-10-10-10s-10 4.477-10 10 4.477 10 10 10 10-4.477 10-10z"
                >
                    <animateTransform attributeName="transform" type="rotate" from="0 67 67" to="-360 67 67" dur="2.5s" repeatCount="indefinite" />
                </path>
                <path
                    d="M28.19 40.31c6.627 0 12-5.374 12-12 0-6.628-5.373-12-12-12-6.628 0-12 5.372-12 12 0 6.626 5.372 12 12 12zm30.72-19.825c4.686 4.687 12.284 4.687 16.97 0 4.686-4.686 4.686-12.284 0-16.97-4.686-4.687-12.284-4.687-16.97 0-4.687 4.686-4.687 12.284 0 16.97zm35.74 7.705c0 6.627 5.37 12 12 12 6.626 0 12-5.373 12-12 0-6.628-5.374-12-12-12-6.63 0-12 5.372-12 12zm19.822 30.72c-4.686 4.686-4.686 12.284 0 16.97 4.687 4.686 12.285 4.686 16.97 0 4.687-4.686 4.687-12.284 0-16.97-4.685-4.687-12.283-4.687-16.97 0zm-7.704 35.74c-6.627 0-12 5.37-12 12 0 6.626 5.373 12 12 12s12-5.374 12-12c0-6.63-5.373-12-12-12zm-30.72 19.822c-4.686-4.686-12.284-4.686-16.97 0-4.686 4.687-4.686 12.285 0 16.97 4.686 4.687 12.284 4.687 16.97 0 4.687-4.685 4.687-12.283 0-16.97zm-35.74-7.704c0-6.627-5.372-12-12-12-6.626 0-12 5.373-12 12s5.374 12 12 12c6.628 0 12-5.373 12-12zm-19.823-30.72c4.687-4.686 4.687-12.284 0-16.97-4.686-4.686-12.284-4.686-16.97 0-4.687 4.686-4.687 12.284 0 16.97 4.686 4.687 12.284 4.687 16.97 0z"
                >
                    <animateTransform attributeName="transform" type="rotate" from="0 67 67" to="360 67 67" dur="8s" repeatCount="indefinite" />
                </path>
            </svg>
        </div>

        <!-- Utilisation de AppLayout du package -->
        <AppLayout
            :show-header="true"
            :show-sidebar="true"
            :show-footer="true"
            :sidebar-items="sidebarItems"
            header-title="Prolog IMS"
            header-surface="solid"
            :header-shell-theme="headerShellTheme"
            :sidebar-shell-theme="sidebarShellTheme"
            :logo="LogoComponent"
            class="main-container text-black dark:text-white-dark"
        >
            <!-- Slot par défaut : Contenu principal avec Header local personnalisé -->
            <template #default>
                <div class="main-content flex flex-col min-h-screen">
                    <!-- Zone de contenu avec animation -->
                    <div class="animation flex-1">
                        <router-view></router-view>
                    </div>
                </div>
            </template>

          
        </AppLayout>
    </div>
</template>

<script setup lang="ts">
    import { ref, onMounted, computed, markRaw } from 'vue';
    // Composant AppLayout du package
    import { AppLayout } from '@SMATCH-Digital-dev/vue-system-design';
    import { headerShellTheme, sidebarShellTheme } from '@/theme/shellChrome';
    import type { SidebarItem } from '@SMATCH-Digital-dev/vue-system-design';
    // Composants locaux
    import Logo from '@/components/layout/Logo.vue';
    import MdiIcon from '@/components/MdiIcon.vue';
    import { createMdiIconComponent } from '@/utils/createMdiIconComponent';
    // i18n
    import { useI18n } from 'vue-i18n';
    import appSetting from '@/app-setting';

    import { useAppStore } from '@/stores/index';
    const store = useAppStore();
    const { t } = useI18n();
    const showTopButton = ref(false);

    const LogoComponent = markRaw(Logo);

    const IconMenuDashboard = createMdiIconComponent('mdi-view-dashboard-outline');
    const IconMenuInventory = createMdiIconComponent('mdi-clipboard-list-outline');

    const sidebarItems = computed<SidebarItem[]>(() => [
        {
            path: '/',
            label: t('dashboard'),
            icon: IconMenuDashboard,
        },
        {
            path: '/inventory/management',
            label: t('inventaire'),
            icon: IconMenuInventory,
        },
    ]);

    onMounted(() => {
        window.onscroll = () => {
            if (document.body.scrollTop > 50 || document.documentElement.scrollTop > 50) {
                showTopButton.value = true;
            } else {
                showTopButton.value = false;
            }
        };

        const eleanimation: any = document.querySelector('.animation');
        if (eleanimation) {
            eleanimation.addEventListener('animationend', function () {
                appSetting.changeAnimation('remove');
            });
        }
        store.toggleMainLoader();
    });

    const goToTop = () => {
        document.body.scrollTop = 0;
        document.documentElement.scrollTop = 0;
    };
</script>
