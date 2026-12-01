import { describe, expect, it } from 'vitest'
import { SHELL_PRIMARY, headerShellTheme, sidebarShellTheme } from '@/theme/shellChrome'

describe('couleurs du layout', () => {
    it('menu latéral et barre du haut en #122a54, texte lisible', () => {
        expect(SHELL_PRIMARY).toBe('#122a54')
        expect(headerShellTheme.backgroundColor).toBe('#122a54')
        expect(sidebarShellTheme.backgroundColor).toBe('#122a54')
        expect(headerShellTheme.surface).toBe('solid')
        expect(sidebarShellTheme.textColorActive).toBe('#FFFFFF')
    })
})
