import { describe, it, expect } from 'vitest'
import { patchLogoutRedirect } from '../../vite-plugin-fix-system-design'
// Dist installé du design system (texte brut, sans passer par le plugin)
import dist from '../../node_modules/@SMATCH-Digital-dev/vue-system-design/dist/index.js?raw'

describe('patchLogoutRedirect (bouton Déconnexion de l’AppLayout)', () => {
    it.each(['p.push("/login")', 'M.push("/login")', '$r.push( \'/login\' )'])('remplace %s', (snippet) => {
        const out = patchLogoutRedirect(`P = () => { ${snippet}; }`)
        expect(out).toContain('globalThis.__appLogout')
        expect(out).not.toContain('/login')
    })

    it('ne touche pas aux autres navigations', () => {
        const code = 'I = () => { M.push("/notifications"); }, L = (F) => { M.push(F.path); }'
        expect(patchLogoutRedirect(code)).toBe(code)
    })

    it('le dist installé du design system est bien corrigé', () => {
        const patched = patchLogoutRedirect(dist)
        expect(patched).not.toMatch(/\.push\(\s*["']\/login["']\s*\)/)
        expect(patched).toContain('globalThis.__appLogout')
    })
})
