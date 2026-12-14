import type {
  StatementCommitPayload,
  StatementCommitResponse,
  StatementImportDetail,
  StatementImportFilters,
  StatementImportSummary,
  StatementParseResponse,
} from '~/types/statement-import'
import { useApi } from '~/composables/useApi'

/** Límite de `FileInterceptor` en `statement-import.controller.ts`. */
export const MAX_STATEMENT_BYTES = 15 * 1024 * 1024
export const STATEMENT_MIME = 'application/pdf'

export interface ParseStatementInput {
  /** PDF a analizar. El backend solo acepta PDF (valida la firma `%PDF-`). */
  file: File
  /** Cuenta propia del estado de cuenta; si se omite el backend la infiere del encabezado. */
  accountId?: string
  /** Titular declarado, ayuda a detectar transferencias internas. */
  holderName?: string
  /** Incluir movimientos de subcuentas/cajitas (quedan marcados para revisión). */
  includeSubAccounts?: boolean
}

/** Valida formato y tamaño en el cliente antes de gastar una llamada al LLM. */
export function validateStatementFile(file: File | null | undefined): string | null {
  if (!file) return 'Selecciona un archivo PDF.'
  const esPdf = file.type === STATEMENT_MIME || file.name.toLowerCase().endsWith('.pdf')
  if (!esPdf) return 'El archivo debe ser un PDF. Las imágenes aún no están soportadas por el backend.'
  if (file.size === 0) return 'El archivo está vacío.'
  if (file.size > MAX_STATEMENT_BYTES) return 'El PDF supera el máximo de 15 MB.'
  return null
}

/**
 * `POST /statement-imports/parse` (multipart).
 * Ojo: no se fija `Content-Type`; el navegador agrega el boundary.
 */
export function parseStatement(input: ParseStatementInput) {
  const form = new FormData()
  form.append('file', input.file, input.file.name)
  if (input.accountId) form.append('accountId', input.accountId)
  if (input.holderName?.trim()) form.append('holderName', input.holderName.trim())
  form.append('includeSubAccounts', String(input.includeSubAccounts ?? true))

  return useApi().api<StatementParseResponse>('/statement-imports/parse', {
    method: 'POST',
    body: form,
  })
}

/** `POST /statement-imports/:id/commit` — revalida y guarda en una sola transacción. */
export function commitStatementImport(importId: string, payload: StatementCommitPayload) {
  return useApi().api<StatementCommitResponse>(`/statement-imports/${importId}/commit`, {
    method: 'POST',
    body: payload,
  })
}

export interface StatementImportPage {
  data: StatementImportSummary[]
  total: number
}

/**
 * `GET /statement-imports` — historial paginado.
 * El backend responde `{ message, total, data }`; normalizamos por si cambia.
 */
export async function listStatementImports(filters: StatementImportFilters = {}): Promise<StatementImportPage> {
  const res = await useApi().api<{ data?: StatementImportSummary[], total?: number }>('/statement-imports', {
    query: {
      pagina: filters.pagina,
      registros: filters.registros,
      buscar: filters.buscar?.trim() || undefined,
      status: filters.status || undefined,
      accountId: filters.accountId || undefined,
    },
  })
  return { data: res?.data ?? [], total: res?.total ?? 0 }
}

/** `GET /statement-imports/:id` — encabezado, borradores y checks guardados. */
export function getStatementImport(importId: string) {
  return useApi().api<StatementImportDetail>(`/statement-imports/${importId}`)
}
