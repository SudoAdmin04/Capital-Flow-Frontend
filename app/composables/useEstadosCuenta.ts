import { listAccounts, type Account } from '~/services/accounts.service'
import { listCategories, type Category } from '~/services/categories.service'
import { listDebts, type Debt } from '~/services/debts.service'
import {
  commitStatementImport,
  getStatementImport,
  listStatementImports,
  parseStatement,
  validateStatementFile,
} from '~/services/statement-import.service'
import { validateDraft } from '~/schemas/estados-cuenta.schema'
import type {
  StatementAppliedRule,
  StatementCommitResponse,
  StatementDraft,
  StatementDuplicateMatch,
  StatementDraftSource,
  StatementImportStatus,
  StatementImportSummary,
  StatementMappingChecks,
  StatementParseResponse,
  StatementRejectedMovement,
  StatementDraftOverride,
} from '~/types/statement-import'
import { getApiMessage } from '~/utils/api-error'

export type DraftType = 'income' | 'expense' | 'transfer'

/** Fila editable del borrador. Los `transaction.*` originales quedan en `source`. */
export interface DraftRow {
  index: number
  selected: boolean
  expanded: boolean
  type: DraftType
  accountId: string
  destinationAccountId: string
  categoryId: string
  debtId: string
  amount: number | undefined
  date: string
  concept: string
  reference: string
  description: string
  // Metadatos solo lectura
  source: StatementDraftSource
  warnings: string[]
  needsReview: boolean
  possibleDuplicate: boolean
  duplicateOf: StatementDuplicateMatch | null
  appliedRule: StatementAppliedRule | null
}

export interface ImportFilters {
  search: string
  needsReview: boolean
  duplicates: boolean
  internal: boolean
}

/** Filtros del historial (`GET /statement-imports`). */
export interface HistoryFilters {
  pagina: number
  registros: number
  buscar: string
  status: '' | StatementImportStatus
  accountId: string
}

function toRow(draft: StatementDraft): DraftRow {
  const t = draft.transaction
  return {
    index: draft.index,
    selected: true,
    expanded: false,
    type: (t.type ?? 'expense') as DraftType,
    accountId: t.accountId ?? '',
    destinationAccountId: t.destinationAccountId ?? '',
    categoryId: t.categoryId ?? '',
    debtId: t.debtId ?? '',
    amount: t.amount != null ? Number(t.amount) : undefined,
    date: t.date ?? draft.source.date,
    concept: t.concept ?? draft.source.cleanConcept ?? '',
    reference: t.reference ?? draft.source.reference ?? '',
    description: t.description ?? '',
    source: draft.source,
    warnings: [...(draft.warnings ?? [])],
    needsReview: !!draft.needsReview,
    possibleDuplicate: !!draft.possibleDuplicate,
    duplicateOf: draft.duplicateOf ?? null,
    appliedRule: draft.appliedRule ?? null,
  }
}

export const useEstadosCuenta = () => {
  const toast = useToast()

  // --- catálogos ---------------------------------------------------------
  const cuentas = ref<Account[]>([])
  const categorias = ref<Category[]>([])
  const deudas = ref<Debt[]>([])
  const loadingCatalogos = ref(false)
  const catalogosError = ref<string | null>(null)

  // --- formulario de subida ---------------------------------------------
  const archivo = ref<File | null>(null)
  const cuentaDestino = ref<string>('')
  const titular = ref<string>('')
  const incluirSubcuentas = ref(true)

  // --- estado del análisis ----------------------------------------------
  const parsing = ref(false)
  const parseError = ref<string | null>(null)
  const resultado = ref<StatementParseResponse | null>(null)
  const filas = ref<DraftRow[]>([])
  const filtros = reactive<ImportFilters>({
    search: '',
    needsReview: false,
    duplicates: false,
    internal: false,
  })

  // --- estado del commit ------------------------------------------------
  const committing = ref(false)
  const commitError = ref<string | null>(null)
  const commitResult = ref<StatementCommitResponse | null>(null)
  const permitirDuplicados = ref(false)
  const omitirInvalidos = ref(false)
  const marcarConciliados = ref(false)

  // --- historial de importaciones ---------------------------------------
  const historial = ref<StatementImportSummary[]>([])
  const historialTotal = ref(0)
  const historialLoading = ref(false)
  const historialError = ref<string | null>(null)
  const cargandoImportacion = ref(false)
  const historialFiltros = reactive<HistoryFilters>({
    pagina: 1,
    registros: 10,
    buscar: '',
    status: '',
    accountId: '',
  })

  // --- catálogos derivados ----------------------------------------------
  const cuentaById = computed(() => new Map(cuentas.value.map(c => [c.id, c])))
  const categoriaById = computed(() => new Map(categorias.value.map(c => [c.id, c])))

  const cuentaOpts = computed(() => cuentas.value.map(c => ({
    value: c.id,
    label: `${c.name}${c.last4 ? ` · ••${c.last4}` : ''}`,
    institution: c.institution ?? undefined,
  })))

  /** Categorías compatibles: `income` exige kind `income`; egreso exige kind distinto. */
  function categoriasPara(tipo: DraftType) {
    if (tipo === 'transfer') return []
    const esperaIngreso = tipo === 'income'
    return categorias.value
      .filter(c => (c.kind === 'income') === esperaIngreso)
      .map(c => ({ value: c.id, label: c.name }))
  }

  const deudaOpts = computed(() => deudas.value.map(d => ({
    value: d.id,
    label: d.counterparty ? `${d.name} · ${d.counterparty}` : d.name,
  })))

  const cuentaDelEstado = computed(() => cuentaById.value.get(resultado.value?.accountId ?? '') ?? null)

  const moneda = computed(() =>
    resultado.value?.header.currency || cuentaDelEstado.value?.currency || 'MXN',
  )

  // --- validación por fila ----------------------------------------------
  function erroresFila(row: DraftRow): Record<string, string> {
    const errores = validateDraft({
      type: row.type,
      accountId: row.accountId,
      destinationAccountId: row.destinationAccountId || undefined,
      categoryId: row.categoryId || undefined,
      debtId: row.debtId || undefined,
      amount: row.amount,
      date: row.date,
      concept: row.concept,
      reference: row.reference || undefined,
      description: row.description || undefined,
    })

    if (row.type !== 'transfer' && row.categoryId) {
      const categoria = categoriaById.value.get(row.categoryId)
      if (categoria) {
        const esIngreso = categoria.kind === 'income'
        if (esIngreso !== (row.type === 'income') && !errores.categoryId) {
          errores.categoryId = 'La categoría no corresponde al tipo de movimiento'
        }
      }
    }
    return errores
  }

  const erroresPorFila = computed(() => {
    const map = new Map<number, Record<string, string>>()
    for (const row of filas.value) map.set(row.index, erroresFila(row))
    return map
  })

  function issuesDe(row: DraftRow): string[] {
    return Object.values(erroresPorFila.value.get(row.index) ?? {})
  }

  function filaValida(row: DraftRow): boolean {
    return Object.keys(erroresPorFila.value.get(row.index) ?? {}).length === 0
  }

  // --- filtros / derivados ----------------------------------------------
  const filasFiltradas = computed(() => {
    const q = filtros.search.trim().toLowerCase()
    return filas.value.filter((row) => {
      if (filtros.needsReview && !row.needsReview) return false
      if (filtros.duplicates && !row.possibleDuplicate) return false
      if (filtros.internal && !(row.source.kind === 'TRANSFER_INTERNAL' || row.source.kind === 'CARD_PAYMENT')) return false
      if (!q) return true
      return [row.concept, row.description, row.reference, row.source.rawConcept, row.source.subAccountName]
        .filter(Boolean)
        .some(texto => String(texto).toLowerCase().includes(q))
    })
  })

  const filtrosActivos = computed(() =>
    (filtros.needsReview ? 1 : 0) + (filtros.duplicates ? 1 : 0) + (filtros.internal ? 1 : 0) + (filtros.search.trim() ? 1 : 0),
  )

  const resumen = computed(() => {
    const checks: StatementMappingChecks | null = resultado.value?.checks ?? null
    const validas = filas.value.filter(r => filaValida(r))
    return {
      detectados: checks?.counts.movements ?? filas.value.length,
      borradores: filas.value.length,
      rechazados: resultado.value?.rejected.length || checks?.counts.rejected || 0,
      requierenRevision: filas.value.filter(r => r.needsReview).length,
      duplicados: filas.value.filter(r => r.possibleDuplicate).length,
      seleccionados: filas.value.filter(r => r.selected).length,
      conErrores: filas.value.length - validas.length,
      totalValido: validas
        .filter(r => r.type !== 'transfer')
        .reduce((suma, r) => suma + (Number(r.amount) || 0), 0),
    }
  })

  const balance = computed(() => resultado.value?.checks.balance ?? null)
  const alertas = computed(() => resultado.value?.checks.issues ?? [])
  const notasModelo = computed(() => resultado.value?.checks.notes ?? [])
  const rechazados = computed<StatementRejectedMovement[]>(() => resultado.value?.rejected ?? [])

  const hayDescuadre = computed(() => balance.value?.isBalanced === false)
  const evaluados = computed(() => filas.value.length > 0)

  /**
   * Movimientos que el backend realmente va a crear: el commit confirma todos
   * los borradores válidos (no admite índices), y omite duplicados salvo que se
   * permitan explícitamente.
   */
  const registrara = computed(() => filas.value.filter(r =>
    filaValida(r) && (!r.possibleDuplicate || permitirDuplicados.value),
  ).length)

  const puedeConfirmar = computed(() =>
    evaluados.value
    && !committing.value
    && !commitResult.value
    && registrara.value > 0,
  )
  /** Filas que el commit va a omitir (inválidas o duplicados no permitidos). */
  const omitidasEnCommit = computed(() =>
    filas.value.filter(r =>
      !filaValida(r) || (r.possibleDuplicate && !permitirDuplicados.value),
    ).length,
  )

  // --- acciones de catálogos --------------------------------------------
  async function loadCatalogos() {
    loadingCatalogos.value = true
    catalogosError.value = null
    try {
      const [c, cat, d] = await Promise.all([listAccounts(), listCategories(), listDebts()])
      cuentas.value = c
      categorias.value = cat as Category[]
      deudas.value = d
    } catch (e: unknown) {
      catalogosError.value = getApiMessage(e, 'No se pudieron cargar cuentas, categorías y deudas')
    } finally {
      loadingCatalogos.value = false
    }
  }

  // --- acciones de historial ---------------------------------------------
  /** Carga el historial aplicando los filtros vigentes (o un parche puntual). */
  async function cargarHistorial(patch: Partial<HistoryFilters> = {}) {
    Object.assign(historialFiltros, patch)
    historialLoading.value = true
    historialError.value = null
    try {
      const res = await listStatementImports({
        pagina: historialFiltros.pagina,
        registros: historialFiltros.registros,
        buscar: historialFiltros.buscar,
        status: historialFiltros.status || undefined,
        accountId: historialFiltros.accountId || undefined,
      })
      historial.value = res.data
      historialTotal.value = res.total
    } catch (e: unknown) {
      historialError.value = getApiMessage(e, 'No se pudo cargar el historial de estados de cuenta')
    } finally {
      historialLoading.value = false
    }
  }

  /**
   * Reabre una importación guardada en modo revisión. Solo las importaciones en
   * estado `parsed` aceptan commit: `committed` ya creó sus movimientos y
   * `failed` no tiene borradores confiables.
   */
  async function abrirImportacion(id: string): Promise<boolean> {
    if (!id) return false
    cargandoImportacion.value = true
    try {
      const detalle = await getStatementImport(id)

      if (detalle.status !== 'parsed') {
        toast.add({
          title: detalle.status === 'committed' ? 'Importación ya confirmada' : 'Importación fallida',
          description: detalle.status === 'committed'
            ? 'Sus movimientos ya están registrados. Puedes consultarla en el historial.'
            : 'El análisis no generó borradores reutilizables. Vuelve a subir el PDF.',
          color: 'warning',
          icon: 'i-lucide-info',
        })
        return false
      }

      resultado.value = {
        importId: detalle.id,
        status: detalle.status,
        accountId: detalle.accountId,
        header: detalle.header,
        drafts: detalle.drafts,
        rejected: [],
        checks: detalle.checks,
      }
      filas.value = detalle.drafts.map(toRow)
      cuentaDestino.value = detalle.accountId
      commitResult.value = null
      commitError.value = null
      parseError.value = null
      permitirDuplicados.value = false
      omitirInvalidos.value = false
      marcarConciliados.value = false
      Object.assign(filtros, { search: '', needsReview: false, duplicates: false, internal: false })

      toast.add({
        title: 'Importación reabierta',
        description: `${detalle.drafts.length} ${detalle.drafts.length === 1 ? 'movimiento listo' : 'movimientos listos'} para revisar.`,
        color: 'success',
        icon: 'i-lucide-history',
      })
      return true
    } catch (e: unknown) {
      toast.add({
        title: 'No se pudo abrir la importación',
        description: getApiMessage(e, 'Verifica que la importación exista y te pertenezca.'),
        color: 'error',
        icon: 'i-lucide-triangle-alert',
      })
      return false
    } finally {
      cargandoImportacion.value = false
    }
  }

  // --- acciones de subida ------------------------------------------------
  function setArchivo(file: File | null) {
    const error = validateStatementFile(file)
    if (error && file) {
      toast.add({ title: 'Archivo no válido', description: error, color: 'error', icon: 'i-lucide-triangle-alert' })
      return false
    }
    archivo.value = file
    return true
  }

  function limpiarArchivo() {
    archivo.value = null
  }

  function reset() {
    archivo.value = null
    parseError.value = null
    resultado.value = null
    filas.value = []
    commitError.value = null
    commitResult.value = null
    permitirDuplicados.value = false
    omitirInvalidos.value = false
    marcarConciliados.value = false
    Object.assign(filtros, { search: '', needsReview: false, duplicates: false, internal: false })
  }

  async function analizar() {
    const error = validateStatementFile(archivo.value)
    if (error) {
      parseError.value = error
      toast.add({ title: 'Revisa el archivo', description: error, color: 'error', icon: 'i-lucide-triangle-alert' })
      return
    }

    parsing.value = true
    parseError.value = null
    commitError.value = null
    commitResult.value = null
    try {
      const res = await parseStatement({
        file: archivo.value!,
        accountId: cuentaDestino.value || undefined,
        holderName: titular.value || undefined,
        includeSubAccounts: incluirSubcuentas.value,
      })
      resultado.value = res
      filas.value = res.drafts.map(toRow)
      toast.add({
        title: 'Estado de cuenta analizado',
        description: `${res.drafts.length} movimientos detectados${res.rejected.length ? ` · ${res.rejected.length} descartados` : ''}.`,
        color: 'success',
        icon: 'i-lucide-circle-check',
      })
      await cargarHistorial()
    } catch (e: unknown) {
      parseError.value = getApiMessage(e, 'No se pudo analizar el estado de cuenta')
    } finally {
      parsing.value = false
    }
  }

  // --- acciones sobre filas ---------------------------------------------
  function setTipo(row: DraftRow, tipo: DraftType) {
    row.type = tipo
    // Reglas de dominio: transfer no lleva categoría; ingreso/egreso no llevan destino.
    if (tipo === 'transfer') row.categoryId = ''
    else row.destinationAccountId = ''
  }

  function toggleFila(row: DraftRow, value?: boolean) {
    row.selected = value ?? !row.selected
  }

  function toggleTodas(value: boolean) {
    for (const row of filas.value) row.selected = value
  }

  function toggleExpandida(row: DraftRow) {
    row.expanded = !row.expanded
  }

  /**
   * Aplica la categoría solo a las filas seleccionadas cuyo tipo es compatible
   * (`income` exige categoría `income`, egreso exige kind distinto). Las filas
   * incompatibles se dejan intactas para no generar `category_kind_mismatch`.
   */
  function aplicarCategoriaMasiva(categoryId: string) {
    const categoria = categoriaById.value.get(categoryId)
    if (!categoria) return
    const esperaIngreso = categoria.kind === 'income'
    const candidatas = filas.value.filter(r => r.selected && r.type !== 'transfer')
    const compatibles = candidatas.filter(r => (r.type === 'income') === esperaIngreso)
    for (const row of compatibles) row.categoryId = categoryId

    const incompatibles = candidatas.length - compatibles.length
    if (compatibles.length) {
      toast.add({
        title: 'Categoría aplicada',
        description: [
          `${compatibles.length} ${compatibles.length === 1 ? 'movimiento actualizado' : 'movimientos actualizados'}.`,
          incompatibles
            ? `${incompatibles} ${incompatibles === 1 ? 'omitido' : 'omitidos'} por ser de tipo distinto.`
            : '',
        ].filter(Boolean).join(' '),
        color: 'success',
        icon: 'i-lucide-circle-check',
      })
    } else {
      toast.add({
        title: 'Sin cambios',
        description: 'La categoría no corresponde al tipo de los movimientos seleccionados.',
        color: 'warning',
        icon: 'i-lucide-triangle-alert',
      })
    }
  }

  // --- commit ------------------------------------------------------------
  /**
   * Construye la corrección de una fila enviando solo los campos que pasan la
   * validación del DTO. Si un campo quedó inválido (p. ej. monto vacío), se omite
   * para que el backend revalide el borrador original en vez de rechazar el lote
   * completo con un 400 de class-validator.
   */
  function toOverride(row: DraftRow): StatementDraftOverride {
    const errores = erroresFila(row)
    const sinError = (campo: string) => !errores[campo]

    const override: StatementDraftOverride = { index: row.index, type: row.type }

    if (sinError('accountId') && row.accountId) override.accountId = row.accountId
    if (sinError('amount') && row.amount != null) override.amount = Number(row.amount)
    if (sinError('date') && row.date) override.date = row.date
    if (sinError('concept') && row.concept.trim()) override.concept = row.concept.trim()
    if (sinError('reference')) override.reference = row.reference.trim()
    if (sinError('description')) override.description = row.description
    if (sinError('debtId') && row.debtId) override.debtId = row.debtId

    if (row.type === 'transfer') {
      if (sinError('destinationAccountId') && row.destinationAccountId) {
        override.destinationAccountId = row.destinationAccountId
      }
    } else if (sinError('categoryId') && row.categoryId) {
      override.categoryId = row.categoryId
    }

    if (marcarConciliados.value) override.status = 'reconciled'
    return override
  }

  async function confirmar() {
    if (!resultado.value) return
    const invalidas = filas.value.filter(r => !filaValida(r))
    if (invalidas.length && !omitirInvalidos.value) {
      commitError.value = `Corrige ${invalidas.length} ${invalidas.length === 1 ? 'movimiento' : 'movimientos'} con errores o activa «Omitir inválidos».`
      return
    }
    if (!filas.value.some(r => filaValida(r))) {
      commitError.value = 'No hay movimientos válidos para registrar.'
      return
    }

    committing.value = true
    commitError.value = null
    try {
      const res = await commitStatementImport(resultado.value.importId, {
        overrides: filas.value.map(toOverride),
        allowPossibleDuplicates: permitirDuplicados.value,
        skipInvalid: omitirInvalidos.value,
      })
      commitResult.value = res
      toast.add({
        title: `${res.created} ${res.created === 1 ? 'movimiento registrado' : 'movimientos registrados'}`,
        description: [
          res.skippedDuplicates.length ? `${res.skippedDuplicates.length} duplicados omitidos` : '',
          res.skippedInvalid.length ? `${res.skippedInvalid.length} inválidos omitidos` : '',
        ].filter(Boolean).join(' · ') || 'La importación quedó conciliada.',
        color: 'success',
        icon: 'i-lucide-circle-check',
      })
      await cargarHistorial()
    } catch (e: unknown) {
      commitError.value = getApiMessage(e, 'No se pudo confirmar la importación')
    } finally {
      committing.value = false
    }
  }

  return {
    // catálogos
    cuentas, categorias, deudas, loadingCatalogos, catalogosError, loadCatalogos,
    cuentaOpts, deudaOpts, categoriasPara, moneda, cuentaDelEstado,
    // subida
    archivo, cuentaDestino, titular, incluirSubcuentas,
    setArchivo, limpiarArchivo, analizar, reset,
    parsing, parseError, resultado,
    // filas
    filas, filasFiltradas, filtros, filtrosActivos,
    erroresPorFila, issuesDe, filaValida,
    setTipo, toggleFila, toggleTodas, toggleExpandida, aplicarCategoriaMasiva,
    // resumen
    resumen, balance, alertas, notasModelo, rechazados, hayDescuadre,
    // historial
    historial, historialTotal, historialLoading, historialError, historialFiltros,
    cargarHistorial, cargandoImportacion, abrirImportacion,
    // commit
    committing, commitError, commitResult, permitirDuplicados, omitirInvalidos, marcarConciliados,
    puedeConfirmar, registrara, omitidasEnCommit, confirmar,
    evaluados,
  }
}
