/**
 * État de stock (stock théorique) d'un magasin, pour le détail inventaire.
 */
export const STOCK_IMPORTED_LABEL = 'Importé'
export const STOCK_NOT_IMPORTED_LABEL = 'Non importé'

export function stockImportLabel(magasin: { stock_imported?: boolean; stock_lines?: number }): string {
    if (magasin.stock_imported === undefined) return '—'
    return magasin.stock_imported ? STOCK_IMPORTED_LABEL : STOCK_NOT_IMPORTED_LABEL
}

export const STOCK_IMPORT_BADGE_STYLES = [
    {
        value: STOCK_IMPORTED_LABEL,
        class: 'inline-flex items-center rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-500/30 dark:bg-emerald-900/40 dark:text-emerald-200',
    },
    {
        value: STOCK_NOT_IMPORTED_LABEL,
        class: 'inline-flex items-center rounded-md bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800 ring-1 ring-red-500/30 dark:bg-red-900/40 dark:text-red-200',
    },
] as const
