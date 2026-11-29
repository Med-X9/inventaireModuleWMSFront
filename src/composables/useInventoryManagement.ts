/**
 * Composable pour la gestion complète des inventaires
 *
 * Fournit :
 * - Configuration des colonnes DataTable
 * - Actions disponibles sur les inventaires
 * - Gestion des modales d'import et de planification
 * - Handlers pour les opérations DataTable
 *
 * @module useInventoryManagement
 */

// ===== IMPORTS =====

import { canUseInventoryListAction } from '@/constants/roles'
import { getUserRoles } from '@/utils/rbac'
import { ref, computed, nextTick } from 'vue'
import { INITIALIZATION_DELAY_MS } from '@/composables/useInventoryResults.constants'
import { createDataTableOperationHandler } from '@/composables/dataTable/createDataTableOperationHandler'
import { createQueuedTableEventHandler } from '@/composables/dataTable/useDataTableInitQueue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { alertService } from '@/services/alertService'
import { useInventoryStore } from '@/stores/inventory'
import type { InventoryTable } from '@/models/Inventory'
// Imports depuis le package @SMATCH-Digital-dev/vue-system-design (conforme à la documentation)
import type { QueryModel, DataTableColumn, ActionConfig, ColumnDataType } from '@SMATCH-Digital-dev/vue-system-design'
import { rowKey, singleFlight, singleFlightByKey } from '@/composables/useAsyncAction'

// ===== CONSTANTES =====

/**
 * Options de statut disponibles pour les inventaires
 */
const INVENTORY_STATUS_OPTIONS = [
    { value: 'EN CONFIGURATION', label: 'EN CONFIGURATION' },
    { value: 'EN PREPARATION', label: 'EN PREPARATION' },
    { value: 'EN REALISATION', label: 'EN REALISATION' },
    { value: 'TERMINE', label: 'TERMINE' },
    { value: 'CLOTURE', label: 'CLOTURE' }
]

/**
 * Styles des badges pour chaque statut
 */
const STATUS_BADGE_STYLES = [
    {
        value: 'EN CONFIGURATION',
        class: 'inline-flex items-center rounded-md bg-violet-50 px-2 py-1 text-xs font-medium text-violet-800 ring-1 ring-violet-600/20 ring-inset'
    },
    {
        value: 'EN PREPARATION',
        class: 'inline-flex items-center rounded-md bg-yellow-50 px-2 py-1 text-xs font-medium text-yellow-800 ring-1 ring-yellow-600/20 ring-inset'
    },
    {
        value: 'EN REALISATION',
        class: 'inline-flex items-center rounded-md bg-blue-50 px-2 py-1 text-xs font-medium text-blue-800 ring-1 ring-blue-600/20 ring-inset'
    },
    {
        value: 'TERMINE',
        class: 'inline-flex items-center rounded-md bg-green-50 px-2 py-1 text-xs font-medium text-green-800 ring-1 ring-green-600/20 ring-inset'
    },
    {
        value: 'CLOTURE',
        class: 'inline-flex items-center rounded-md bg-gray-50 px-2 py-1 text-xs font-medium text-gray-800 ring-1 ring-gray-600/20 ring-inset'
    }
]

// ===== COMPOSABLE =====

/**
 * Composable pour la gestion complète des inventaires
 *
 * @returns Configuration et handlers pour la gestion des inventaires
 */
export function useInventoryManagement() {
    const router = useRouter()
    const inventoryStore = useInventoryStore()
    const { inventories, paginationMetadata, loading: inventoryLoading } = storeToRefs(inventoryStore)

    /** Pagination pour DataTable - harmonisé avec useInventoryResults */
    const pagination = computed(() => {
        const meta = paginationMetadata.value
        return {
            current_page: meta?.page ?? 1,
            total_pages: meta?.totalPages ?? 1,
            total: meta?.total ?? 0,
            page_size: meta?.pageSize ?? 50
        }
    })

    /** Référence au composant DataTable des inventaires */
    const inventoryTableRef = ref<any>(null)

    /** Initialisation DataTable : file d'attente des événements émis au montage */
    const isTableInitialized = ref(false)
    const pendingTableEvents = ref<Array<{ eventType: string; queryModel: QueryModel }>>([])
    const lastExecutedQueryModel = ref<QueryModel | null>(null)

    // ⚡ FIX : inventoryTableKey (basé sur pagination.total/inventories.length) a été supprimé.
    // Il servait de :key volatile sur <DataTable>, ce qui forçait un remount complet du
    // composant à chaque refresh (perte de scroll, tri, filtres...). Voir
    // DIAGNOSTIC-PERFORMANCE-DATATABLE.md et le fix cellRendererPool côté package.

    // ===== ÉTATS RÉACTIFS =====

    // États des modales
    const showImportModal = ref(false)
    const showPlanningModal = ref(false)
    const currentImportInventory = ref<InventoryTable | null>(null)
    const currentPlanningInventory = ref<InventoryTable | null>(null)

    // États d'import
    const isImporting = ref(false)
    const importError = ref<string | null>(null)
    const importErrorDetails = ref<any>(null)
    const importSuccess = ref(false)
    const importSuccessMessage = ref<string | null>(null)
    const selectedFile = ref<File | null>(null)
    const uploadProgress = ref(0)
    const isDragging = ref(false)

    // États de planification
    const planningFile = ref<File | null>(null)
    const isDraggingPlanning = ref(false)
    const isUploadingPlanning = ref(false)
    const planningUploadProgress = ref(0)
    const planningSuccess = ref(false)
    const planningSuccessMessage = ref<string | null>(null)
    const planningError = ref<string | null>(null)
    const planningErrorDetails = ref<any>(null)
    const planningInfoMessage = ref<string | null>(null)

    // ===== CONFIGURATION DES COLONNES =====

    /**
     * Configuration des colonnes du DataTable
     * Chaque colonne est configurée avec ses propriétés d'affichage, tri, filtrage
     */
    const columns: DataTableColumn[] = [
        {
            headerName: 'Libellé',
            field: 'label',
            sortable: true,
            dataType: 'text' as ColumnDataType,
            filterable: true,
            width: 150,
            editable: true,
            visible: true,
            draggable: true,
            autoSize: true,
            icon: 'icon-file-text',
            description: 'Libellé de l\'inventaire'
        },
        {
            headerName: 'Date',
            field: 'date',
            sortable: true,
            dataType: 'date' as ColumnDataType,
            filterable: true,
            width: 150,
            editable: true,
            visible: true,
            draggable: true,
            autoSize: true,
            align: 'center',
            icon: 'icon-calendar',
            description: 'Date inventaire'
        },
        {
            headerName: 'Statut',
            field: 'status',
            sortable: true,
            dataType: 'select' as ColumnDataType,
            filterable: true,
            width: 150,
            editable: false,
            visible: true,
            draggable: true,
            autoSize: true,
            icon: 'icon-status',
            description: 'Statut de l\'inventaire',
            filterConfig: {
                dataType: 'select' as ColumnDataType,
                operator: 'in' as const,
                options: INVENTORY_STATUS_OPTIONS
            },
            badgeStyles: STATUS_BADGE_STYLES,
            badgeDefaultClass: 'inline-flex items-center rounded-md bg-gray-50 px-2 py-1 text-xs font-medium text-gray-800 ring-1 ring-gray-600/20 ring-inset'
        },
        // Colonnes de dates de statut (masquées par défaut)
        {
            headerName: 'Date préparation',
            field: 'en_preparation_status_date',
            sortable: true,
            dataType: 'date',
            filterable: true,
            width: 90,
            editable: false,
            visible: false,
            draggable: true,
            autoSize: true,
            align: 'center',
            icon: 'icon-clock',
            description: 'Date passage en préparation'
        },
        {
            headerName: 'Date réalisation',
            field: 'en_realisation_status_date',
            sortable: true,
            dataType: 'date',
            filterable: true,
            width: 90,
            editable: false,
            visible: false,
            draggable: true,
            autoSize: true,
            align: 'center',
            icon: 'icon-clock',
            description: 'Date passage en réalisation'
        },
        {
            headerName: 'Date terminé',
            field: 'termine_status_date',
            sortable: true,
            dataType: 'date',
            filterable: true,
            width: 90,
            editable: false,
            visible: false,
            draggable: true,
            autoSize: true,
            align: 'center',
            icon: 'icon-clock',
            description: 'Date passage terminé'
        },
        {
            headerName: 'Date clôture',
            field: 'cloture_status_date',
            sortable: true,
            dataType: 'date',
            filterable: true,
            width: 90,
            editable: false,
            visible: false,
            draggable: true,
            autoSize: true,
            align: 'center',
            icon: 'icon-clock',
            description: 'Date passage clôturé'
        },
        {
            headerName: 'Compte',
            field: 'account_name',
            sortable: true,
            dataType: 'text',
            filterable: true,
            width: 100,
            editable: false,
            visible: true,
            draggable: true,
            autoSize: true,
            icon: 'icon-user',
            description: 'Compte'
        }
    ]

    // Validation des colonnes
    // Note: La validation est gérée par le DataTable du package @SMATCH-Digital-dev/vue-system-design
    // La validation locale via dataTableService n'est plus nécessaire
    // columns.forEach(column => {
    //     const validation = dataTableService.validateColumnConfig(column)
    //     if (!validation.isValid) {
    //         console.warn(`Configuration de colonne invalide pour ${column.field}:`, validation.errors)
    //     }
    // })

    // ===== ACTIONS SUR LES INVENTAIRES =====

    /**
     * Actions disponibles dans le DataTable
     * Chaque action définit son comportement et ses conditions d'affichage
     */
    const allActions: ActionConfig[] = [
        {
            label: 'Détail',
            icon: 'mdi-eye-outline',
            color: 'primary',
            onClick: (row: any) => handleDetail(row as InventoryTable),
        },
        {
            label: 'KPI',
            icon: 'mdi-chart-box-outline',
            color: 'info',
            onClick: (row: any) => handleKpi(row as InventoryTable),
            show: (row: any) =>
                ['EN PREPARATION', 'EN REALISATION', 'TERMINE', 'TERMINEE', 'CLOTURE', 'CLOTUREE'].includes(
                    (row as InventoryTable).status
                ),
        },
        {
            label: 'Configurer',
            icon: 'mdi-cog-outline',
            color: 'primary',
            onClick: (row: any) => handleConfigure(row as InventoryTable),
            show: (row: any) => (row as InventoryTable).status === 'EN CONFIGURATION',
        },
        {
            label: 'Planifier',
            icon: 'mdi-calendar-outline',
            color: 'primary',
            onClick: (row: any) => handlePlan(row as InventoryTable),
            show: (row: any) => ['EN PREPARATION', 'EN REALISATION'].includes((row as InventoryTable).status),
        },
        {
            label: 'Ajouter planification',
            icon: 'mdi-plus',
            color: 'primary',
            onClick: (row: any) => handleAddPlanning(row as InventoryTable),
            show: (row: any) => (row as InventoryTable).status === 'EN PREPARATION',
        },
        {
            label: 'Importer image de stock',
            icon: 'mdi-upload-outline',
            color: 'primary',
            onClick: (row: any) => handleImportExcel(row as InventoryTable),
            show: (row: any) => (row as InventoryTable).status === 'EN PREPARATION',
        },
        {
            label: 'Modifier',
            icon: 'mdi-pencil-outline',
            color: 'primary',
            onClick: (row: any) => handleEdit(row as InventoryTable),
            show: (row: any) => (row as InventoryTable).status === 'EN PREPARATION',
        },
        {
            label: 'Supprimer',
            icon: 'mdi-delete-outline',
            color: 'danger',
            onClick: async (row: any) => await handleDelete(row as InventoryTable),
            show: (row: any) => ['EN PREPARATION', 'EN CONFIGURATION'].includes((row as InventoryTable).status),
        },
    ]
    // Droits selon le rôle (direction : Détail et KPI seulement)
    const actions: ActionConfig[] = allActions.filter((a) => canUseInventoryListAction(String(a.label), getUserRoles()))

    // ===== HANDLERS DES ACTIONS =====

    /**
     * Navigation vers la page de détail d'un inventaire
     */
    const handleDetail = (inventory: InventoryTable) => {
        router.push({ name: 'inventory-detail', params: { reference: inventory.reference } })
    }

    /**
     * Navigation vers le dashboard KPI inventaire (tous magasins)
     */
    const handleKpi = (inventory: InventoryTable) => {
        router.push({ name: 'inventory-level-kpi', params: { reference: inventory.reference } })
    }

    /**
     * Navigation vers la page de configuration des comptages
     */
    const handleConfigure = (inventory: InventoryTable) => {
        router.push({ name: 'inventory-configure', params: { reference: inventory.reference } })
    }

    /**
     * Navigation vers la page de planning d'un inventaire
     */
    const handlePlan = (inventory: InventoryTable) => {
        router.push({ name: 'planning-management', params: { reference: inventory.reference } })
    }

    /**
     * Navigation vers la page d'édition d'un inventaire
     */
    const handleEdit = (inventory: InventoryTable) => {
        router.push({ name: 'inventory-edit', params: { reference: inventory.reference } })
    }

    /**
     * Navigation vers la page des résultats d'un inventaire
     */
    const handleResults = (inventory: InventoryTable) => {
        router.push({ name: 'inventory-results', params: { reference: inventory.reference } })
    }

    /**
     * Ouverture de la modal d'import d'image de stock
     */
    const handleImportExcel = (inventory: InventoryTable) => {
        currentImportInventory.value = inventory
        showImportModal.value = true
    }

    /**
     * Ouverture de la modal d'ajout de planification
     */
    const handleAddPlanning = (inventory: InventoryTable) => {
        currentPlanningInventory.value = inventory
        showPlanningModal.value = true
    }

    /**
     * Suppression d'un inventaire avec confirmation
     */
    const handleDelete = singleFlightByKey(rowKey, async (inventory: InventoryTable): Promise<void> => {
        const confirmed = await alertService.confirm({
            title: 'Confirmer la suppression',
            text: `Supprimer l'inventaire "${inventory.label}" ?`
        })
        if (confirmed.isConfirmed) {
            // TODO: Implement delete logic
            alertService.success({ text: 'Inventaire supprimé' })
        }
    })

    // ===== GESTION DES MODALES =====

    /**
     * Fermeture de la modal d'import avec nettoyage complet
     */
    const closeImportModal = () => {
        showImportModal.value = false
        isImporting.value = false
        importError.value = null
        importErrorDetails.value = null
        importSuccess.value = false
        importSuccessMessage.value = null
        currentImportInventory.value = null
        selectedFile.value = null
        uploadProgress.value = 0
        isDragging.value = false
    }

    /**
     * Fermeture de la modal de planification
     */
    const closePlanningModal = () => {
        showPlanningModal.value = false
        planningFile.value = null
        isDraggingPlanning.value = false
        currentPlanningInventory.value = null
    }

    // ===== IMPORT D'IMAGE DE STOCK =====

    /**
     * Import d'image de stock sans barre de progression
     */
    const processImportExcel = async (file: File) => {
        await processImport(file, false)
    }

    /**
     * Import d'image de stock avec barre de progression simulée
     */
    const processImportExcelWithProgress = async (file: File) => {
        await processImport(file, true)
    }

    /**
     * Méthode commune pour l'import d'image de stock
     */
    const processImport = async (file: File, withProgress: boolean = false) => {
        if (!currentImportInventory.value) return

        isImporting.value = true
        importError.value = null
        importErrorDetails.value = null

        if (withProgress) {
            uploadProgress.value = 0
        }

        try {
            const formData = new FormData()
            formData.append('file', file)

            // Simuler la progression si demandé
            let progressInterval: NodeJS.Timeout | null = null
            if (withProgress) {
                progressInterval = setInterval(() => {
                    uploadProgress.value += Math.random() * 15
                    if (uploadProgress.value >= 90) {
                        clearInterval(progressInterval!)
                        progressInterval = null
                    }
                }, 200)
            }

            const response = await inventoryStore.importStockImage(currentImportInventory.value.id, formData)

            if (progressInterval) {
                clearInterval(progressInterval)
            }
            if (withProgress) {
                uploadProgress.value = 100
            }

            importSuccess.value = true
            importSuccessMessage.value = response?.message || 'Import terminé avec succès'

            setTimeout(() => {
                closeImportModal()
                window.location.reload() // Recharger les données
            }, 2000)

        } catch (error: any) {
            if (withProgress) {
                uploadProgress.value = 0
            }
            importErrorDetails.value = error.response?.data || error
            importError.value = importErrorDetails.value.message || 'Erreur lors de l\'import'
        } finally {
            isImporting.value = false
        }
    }

    // ===== UPLOAD DE PLANIFICATION =====

    /**
     * Upload et traitement d'un fichier de planification
     */
    const processPlanningUpload = async (file: File) => {
        const inventoryId = currentPlanningInventory.value?.id || currentPlanningInventory.value?.reference

        if (!inventoryId) {
            return
        }

        isUploadingPlanning.value = true
        planningError.value = null
        planningErrorDetails.value = null
        planningSuccess.value = false
        planningInfoMessage.value = 'Upload du fichier en cours...'
        planningUploadProgress.value = 0

        try {
            const formData = new FormData()
            formData.append('file', file)

            // Simuler la progression
            const progressInterval = setInterval(() => {
                planningUploadProgress.value += Math.random() * 20
                if (planningUploadProgress.value >= 80) {
                    clearInterval(progressInterval)
                }
            }, 300)

            planningInfoMessage.value = 'Traitement des données de planification...'
            await inventoryStore.importLocationJobsSync(inventoryId, formData)

            clearInterval(progressInterval)
            planningUploadProgress.value = 100

            planningSuccess.value = true
            planningSuccessMessage.value = 'Planification ajoutée avec succès'

            setTimeout(() => {
                closePlanningModal()
                // Rediriger vers la page de planning
                if (currentPlanningInventory.value) {
                    router.push({
                        name: 'planning-management',
                        params: { reference: currentPlanningInventory.value.reference }
                    })
                }
            }, 2000)

        } catch (error: any) {
            planningUploadProgress.value = 0
            planningErrorDetails.value = error.response?.data || error
            planningError.value = error?.message || 'Erreur lors de l\'upload'
        } finally {
            isUploadingPlanning.value = false
            planningInfoMessage.value = null
        }
    }

    // ===== GESTION DES FICHIERS =====

    /**
     * Validation des fichiers Excel
     */
    const validateExcelFile = (file: File): boolean => {
        const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls')
        if (!isExcel) {
            alertService.error({ text: 'Seuls les fichiers Excel (.xlsx, .xls) sont acceptés' })
            return false
        }
        return true
    }

    // ===== HANDLERS D'IMPORT =====

    const handleFileChange = (event: Event) => {
        const target = event.target as HTMLInputElement
        if (target.files && target.files.length > 0) {
            selectedFile.value = target.files[0]
        }
    }

    const handleDragOver = (event: DragEvent) => {
        event.preventDefault()
        isDragging.value = true
    }

    const handleDragLeave = (event: DragEvent) => {
        event.preventDefault()
        isDragging.value = false
    }

    const handleDrop = (event: DragEvent) => {
        event.preventDefault()
        isDragging.value = false

        if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
            const file = event.dataTransfer.files[0]
            if (validateExcelFile(file)) {
                selectedFile.value = file
            }
        }
    }

    // ===== HANDLERS DE PLANIFICATION =====

    const handlePlanningFileChange = (event: Event) => {
        const target = event.target as HTMLInputElement
        if (target.files && target.files.length > 0) {
            planningFile.value = target.files[0]
        }
    }

    const handlePlanningDragOver = (event: DragEvent) => {
        event.preventDefault()
        isDraggingPlanning.value = true
    }

    const handlePlanningDragLeave = (event: DragEvent) => {
        event.preventDefault()
        isDraggingPlanning.value = false
    }

    const handlePlanningDrop = (event: DragEvent) => {
        event.preventDefault()
        isDraggingPlanning.value = false

        if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
            const file = event.dataTransfer.files[0]
            if (validateExcelFile(file)) {
                planningFile.value = file
            }
        }
    }



    // ===== HANDLERS DATATABLE =====

    /**
     * ⚡ PATTERN UNIFIÉ : Handler unique pour toutes les opérations DataTable
     *
     * Le DataTable émet maintenant `query-model-changed` avec TOUS les états préservés.
     * Ce handler utilise le QueryModel reçu sans modifier la configuration du DataTable.
     *
     * ⚠️ IMPORTANT : Ne jamais manipuler directement la configuration du DataTable.
     * Le DataTable gère sa propre configuration et l'émet via les événements.
     *
     * Voir DATATABLE_COMPOSABLE_PATTERN.md pour le pattern complet.
     *
     * @param queryModel - QueryModel complet avec tous les états (pagination, tri, filtres, recherche)
     */
    const handleInventoryOperation = createDataTableOperationHandler({
        fetch: async (queryModel) => {
            await inventoryStore.fetchInventories(queryModel)
        },
        getLastQueryModel: () => lastExecutedQueryModel.value,
        setLastQueryModel: (qm) => {
            lastExecutedQueryModel.value = qm
        },
        onError: async () => {
            await alertService.error({ text: 'Erreur lors du chargement des inventaires' })
        },
    })

    /**
     * Handler unifié pour l'événement query-model-changed
     */
    const onInventoryTableEvent = createQueuedTableEventHandler({
        isInitialized: () => isTableInitialized.value,
        queue: {
            enqueue: (e) => pendingTableEvents.value.push(e),
            drain: () => {
                const events = [...pendingTableEvents.value]
                pendingTableEvents.value = []
                return events
            },
            get length() {
                return pendingTableEvents.value.length
            },
            peek: () => pendingTableEvents.value[0],
            shift: () => pendingTableEvents.value.shift(),
        },
        handleOperation: handleInventoryOperation,
    })

    /**
     * Initialise le tableau : attend l'émission du DataTable (état localStorage) puis charge les données.
     */
    const initializeInventoryTable = async () => {
        isTableInitialized.value = false
        pendingTableEvents.value = []
        lastExecutedQueryModel.value = null

        await nextTick()
        await new Promise((resolve) => setTimeout(resolve, INITIALIZATION_DELAY_MS))

        isTableInitialized.value = true

        if (pendingTableEvents.value.length > 0) {
            const first = pendingTableEvents.value[0]
            pendingTableEvents.value = []
            await handleInventoryOperation(first.queryModel)
            return
        }

        try {
            await inventoryStore.fetchInventories()
            lastExecutedQueryModel.value = null
        } catch {
            alertService.error({ text: 'Erreur lors du chargement des inventaires' })
        }
    }

    // Handlers spécialisés (pour compatibilité avec les anciennes vues)
    // ⚠️ DÉPRÉCIÉ : Utiliser @query-model-changed avec onInventoryTableEvent à la place
    const handlePaginationChanged = (queryModel: QueryModel) => {
        return handleInventoryOperation(queryModel)
    }
    const handleSortChanged = (queryModel: QueryModel) => {
        return handleInventoryOperation(queryModel)
    }
    const handleFilterChanged = (queryModel: QueryModel) => {
        return handleInventoryOperation(queryModel)
    }
    const handleGlobalSearchChanged = (queryModel: QueryModel) => {
        return handleInventoryOperation(queryModel)
    }

    const handleCellValueChanged = () => {
        // TODO: Implémenter l'édition en ligne
    }

    // ===== EXPORT =====

    /**
     * Export des inventaires en CSV
     */
    const handleExportCsv = singleFlight(async () => {
        try {
            await inventoryStore.exportInventories({ export: 'csv' })
            alertService.success({ text: 'Export CSV réussi' })
        } catch (error: any) {
            alertService.error({ text: error?.message || 'Erreur export CSV' })
        }
    })

    /**
     * Export des inventaires en Excel
     */
    const handleExportExcel = singleFlight(async () => {
        try {
            await inventoryStore.exportInventories({ export: 'excel' })
            alertService.success({ text: 'Export Excel réussi' })
        } catch (error: any) {
            alertService.error({ text: error?.message || 'Erreur export Excel' })
        }
    })

    // ===== NAVIGATION =====

    /**
     * Redirection vers la page de création d'inventaire
     */
    const redirectToAdd = () => {
        router.push({ name: 'inventory-create' })
    }

    // ===== CHARGEMENT INITIAL =====

    /** @deprecated Utiliser initializeInventoryTable */
    const loadInventories = initializeInventoryTable

    // ===== RETURN =====

    return {
        // ===== DONNÉES =====
        inventories,
        loadInventories,
        initializeInventoryTable,

        // ===== CONFIGURATION DATATABLE =====
        columns,
        actions,
        pagination,
        inventoryTableRef,
        inventoryLoading,

        // ===== NAVIGATION =====
        redirectToAdd,

        // ===== HANDLERS DATATABLE =====
        // ⚡ RECOMMANDÉ : Utiliser onInventoryTableEvent avec @query-model-changed
        onInventoryTableEvent,
        // Handlers individuels (dépréciés, pour compatibilité)
        handlePaginationChanged,
        handleSortChanged,
        handleFilterChanged,
        handleGlobalSearchChanged,
        handleCellValueChanged,
        handleExportCsv,
        handleExportExcel,

        // ===== MODALES =====
        showImportModal,
        showPlanningModal,
        currentImportInventory,
        currentPlanningInventory,
        closeImportModal,
        closePlanningModal,

        // ===== IMPORT D'IMAGE DE STOCK =====
        isImporting,
        importError,
        importErrorDetails,
        importSuccess,
        importSuccessMessage,
        selectedFile,
        uploadProgress,
        isDragging,
        processImportExcel,
        processImportExcelWithProgress,

        // ===== PLANIFICATION =====
        planningFile,
        isDraggingPlanning,
        isUploadingPlanning,
        planningUploadProgress,
        planningSuccess,
        planningSuccessMessage,
        planningError,
        planningErrorDetails,
        planningInfoMessage,
        processPlanningUpload,

        // ===== HANDLERS DE FICHIERS =====
        handleFileChange,
        handleDragOver,
        handleDragLeave,
        handleDrop,
        handlePlanningFileChange,
        handlePlanningDragOver,
        handlePlanningDragLeave,
        handlePlanningDrop,

        // ===== SERVICES =====
        alertService
    }
}
