/**
 * Couleurs du menu latéral et de la barre du haut (AppLayout du design system).
 * Couleur principale : #122a54.
 */
export const SHELL_PRIMARY = '#122a54'

export const headerShellTheme = {
    surface: 'solid' as const,
    backgroundColor: SHELL_PRIMARY,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    textColor: '#FFFFFF',
    textColorMuted: '#C5CEDD',
    accentColor: '#1A9EFF',
    hoverBackgroundColor: 'rgba(255, 255, 255, 0.08)',
}

export const sidebarShellTheme = {
    surface: 'solid' as const,
    backgroundColor: SHELL_PRIMARY,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    textColor: '#C5CEDD',
    textColorMuted: '#8A99B3',
    textColorActive: '#FFFFFF',
    accentColor: '#1A9EFF',
    activeBackgroundColor: 'rgba(255, 255, 255, 0.12)',
    hoverBackgroundColor: 'rgba(255, 255, 255, 0.08)',
}
