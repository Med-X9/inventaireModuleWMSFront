import { describe, expect, it } from 'vitest'
import { STOCK_IMPORT_BADGE_STYLES, stockImportLabel } from '@/utils/stockImportStatus'

describe('stockImportLabel', () => {
    it('importé / non importé / inconnu', () => {
        expect(stockImportLabel({ stock_imported: true, stock_lines: 12 })).toBe('Importé')
        expect(stockImportLabel({ stock_imported: false, stock_lines: 0 })).toBe('Non importé')
        expect(stockImportLabel({})).toBe('—')
    })

    it('chaque libellé a un badge', () => {
        const values = STOCK_IMPORT_BADGE_STYLES.map((b) => b.value)
        expect(values).toContain(stockImportLabel({ stock_imported: true }))
        expect(values).toContain(stockImportLabel({ stock_imported: false }))
    })
})
