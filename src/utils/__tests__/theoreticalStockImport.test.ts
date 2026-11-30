import { describe, expect, it } from 'vitest'
import { hasImportTask, importFailureToTask, importSuccessToTask } from '@/utils/theoreticalStockImport'

const ctx = { fileName: 'etat_stock_oreal.xlsx', inventoryId: 3, warehouseId: 7 }

describe('importSuccessToTask', () => {
    it('import synchrone (201 + summary) -> tâche COMPLETED sans polling', () => {
        const task = importSuccessToTask({
            success: true,
            message: 'Import réussi',
            data: { inventory_type: 'GENERAL', summary: { total_rows: 12, valid_rows: 12, invalid_rows: 0 } },
        }, ctx)
        expect(task.status).toBe('COMPLETED')
        expect(task.total_rows).toBe(12)
        expect(task.imported_count).toBe(12)
        expect(task.file_name).toBe('etat_stock_oreal.xlsx')
        expect(hasImportTask(task)).toBe(false)
    })

    it('import asynchrone (import_task_id) -> renvoyé tel quel', () => {
        const task = importSuccessToTask({
            success: true, message: 'ok', data: { import_task_id: 42, status: 'PENDING' },
        }, ctx)
        expect(task.import_task_id).toBe(42)
        expect(hasImportTask(task)).toBe(true)
    })

    it('réponse vide -> erreur', () => {
        expect(() => importSuccessToTask({ success: false, message: 'KO' }, ctx)).toThrow('KO')
    })
})

describe('importFailureToTask', () => {
    it('400 synchrone avec erreurs par ligne -> tâche FAILED', () => {
        const task = importFailureToTask({
            success: false,
            message: 'Import échoué',
            errors: [{ row: 3, errors: ["Emplacement 'X' introuvable", 'Quantité invalide'] }, 'erreur globale'],
            summary: { total_rows: 5, valid_rows: 4, invalid_rows: 1 },
        }, ctx)
        expect(task?.status).toBe('FAILED')
        expect(task?.error_count).toBe(1)
        expect(task?.errors?.[0]).toEqual({
            row: 3, message: "Emplacement 'X' introuvable ; Quantité invalide", type: undefined,
        })
        expect(task?.errors?.[1]).toEqual({ message: 'erreur globale' })
    })

    it('400 sans détail (ex. inventaire TOURNANT déjà importé) -> null', () => {
        expect(importFailureToTask({ success: false, message: 'Déjà importé' }, ctx)).toBeNull()
    })
})
