/**
 * Adaptation des réponses d'import du stock théorique.
 *
 * Le backend peut répondre de deux façons à POST .../stocks/import/ :
 * - asynchrone : `data.import_task_id` + statut (PENDING, PROCESSING, ...) → polling ;
 * - synchrone (version actuelle) : import déjà fait, `data.summary` (total / valid / invalid rows),
 *   201 si succès, 400 avec `errors` (liste de chaînes) sinon.
 *
 * Ces fonctions ramènent les deux formats à un `StockImportTaskData` affichable.
 */
import type { StockImportTaskData, StockImportTaskError } from '@/models/TheoreticalStock'

interface SyncSummary {
    total_rows?: number
    valid_rows?: number
    invalid_rows?: number
}

interface ImportResponseBody {
    success?: boolean
    message?: string
    errors?: unknown[]
    inventory_type?: string
    summary?: SyncSummary
    data?: (Partial<StockImportTaskData> & { summary?: SyncSummary; inventory_type?: string }) | null
}

interface ImportContext {
    fileName?: string
    inventoryId?: number | null
    warehouseId?: number | null
}

/** Import asynchrone (une tâche à suivre par polling) ? */
export function hasImportTask(task: StockImportTaskData | null | undefined): task is StockImportTaskData {
    return !!task && typeof task.import_task_id === 'number' && task.import_task_id > 0
}

/** Erreurs backend : chaînes, ou `{ row, errors: [...] }` (import synchrone), ou `{ row, message }`. */
function toErrors(errors: unknown[] | undefined): StockImportTaskError[] {
    return (errors ?? []).map((e) => {
        if (typeof e === 'string') return { message: e }
        const item = (e ?? {}) as { row?: number; message?: string; type?: string; errors?: unknown[] }
        const message = item.message ?? (Array.isArray(item.errors) ? item.errors.map(String).join(' ; ') : undefined)
        return { row: item.row, message, type: item.type }
    })
}

function base(ctx: ImportContext): Partial<StockImportTaskData> {
    return {
        import_task_id: 0,
        file_name: ctx.fileName,
        inventory_id: ctx.inventoryId ?? undefined,
        warehouse_id: ctx.warehouseId ?? undefined,
        created_at: new Date().toISOString(),
    }
}

/** Réponse 2xx de l'import → tâche (asynchrone telle quelle, synchrone = COMPLETED). */
export function importSuccessToTask(body: ImportResponseBody | undefined, ctx: ImportContext = {}): StockImportTaskData {
    const data = body?.data
    if (data && typeof data.import_task_id === 'number' && data.import_task_id > 0) {
        return data as StockImportTaskData
    }
    const summary = data?.summary ?? body?.summary
    if (!summary && body?.success !== true) {
        throw new Error(body?.message || "Réponse d'import invalide")
    }
    const total = summary?.total_rows ?? 0
    const valid = summary?.valid_rows ?? total
    const invalid = summary?.invalid_rows ?? 0
    return {
        ...base(ctx),
        status: 'COMPLETED',
        inventory_type: data?.inventory_type ?? body?.inventory_type,
        total_rows: total,
        processed_rows: total,
        validated_rows: valid,
        imported_count: valid,
        error_count: invalid,
        error_message: null,
        errors: [],
    } as StockImportTaskData
}

/** Réponse 4xx de l'import synchrone → tâche FAILED avec les erreurs ligne par ligne. */
export function importFailureToTask(body: ImportResponseBody | undefined, ctx: ImportContext = {}): StockImportTaskData | null {
    if (!body) return null
    const errors = toErrors(body.errors)
    const summary = body.summary ?? body.data?.summary
    if (!errors.length && !summary) return null
    return {
        ...base(ctx),
        status: 'FAILED',
        inventory_type: body.inventory_type,
        total_rows: summary?.total_rows ?? 0,
        processed_rows: summary?.total_rows ?? 0,
        validated_rows: summary?.valid_rows ?? 0,
        imported_count: 0,
        error_count: summary?.invalid_rows ?? errors.length,
        error_message: body.message ?? null,
        errors,
    } as StockImportTaskData
}
