import type { CreateTransaction } from '~/services/transactions.service'

/**
 * Contratos de `POST /statement-imports/parse` y `POST /statement-imports/:id/commit`.
 *
 * El backend (`statement-import` de NestJS) tipa `header`, `drafts` y `checks`
 * como objetos genéricos en su Swagger, así que estos tipos se mantienen aquí
 * espejando `dto/statement-*.dto.ts`. Si cambian esos DTOs, actualiza este archivo.
 */

export type StatementDirection = 'IN' | 'OUT'

export type StatementMovementKind =
  | 'PAYMENT_OR_PURCHASE'
  | 'TRANSFER_INTERNAL'
  | 'TRANSFER_EXTERNAL'
  | 'INTEREST_OR_YIELD'
  | 'FEE_OR_TAX'
  | 'CARD_PAYMENT'
  | 'OTHER'

/** Solo existen `parsed`, `committed` y `failed` en el backend. */
export type StatementImportStatus = 'parsed' | 'committed' | 'failed'

export interface StatementHeader {
  bank: string | null
  currency: string | null
  accountNumberMasked: string | null
  clabe: string | null
  last4: string | null
  holderName: string | null
  /** `YYYY-MM-DD` */
  periodFrom: string | null
  /** `YYYY-MM-DD` */
  periodTo: string | null
  openingBalance: number | null
  closingBalance: number | null
}

export interface StatementDraftSource {
  date: string
  direction: StatementDirection
  kind: StatementMovementKind
  amount: number
  rawConcept: string
  cleanConcept: string
  richDetails: string | null
  reference: string | null
  suggestedCategoryId: string | null
  suggestedCategoryName: string | null
  /** 0 a 1 */
  confidence: number
  isSubAccount: boolean
  subAccountName: string | null
}

export interface StatementDuplicateMatch {
  id: string
  date: string
  amount: number
  concept: string
  reference: string | null
}

export interface StatementAppliedRule {
  pattern: string
  concept: string | null
  categoryId: string | null
  debtId: string | null
  direction: StatementDirection | null
}

/** Borrador de movimiento; `transaction` respeta `CreateTransactionDto`. */
export interface StatementDraft {
  index: number
  transaction: CreateTransaction
  source: StatementDraftSource
  needsReview: boolean
  warnings: string[]
  possibleDuplicate: boolean
  duplicateOf: StatementDuplicateMatch | null
  appliedRule: StatementAppliedRule | null
}

export interface StatementRejectedMovement {
  index: number
  date: string
  amount: number
  rawConcept: string
  /** `invalid_date`, `non_positive_amount`, `sub_account_skipped`, `duplicate_in_statement` */
  reason: string
}

export interface StatementBalanceCheck {
  openingBalance: number | null
  closingBalance: number | null
  computedClosingBalance: number | null
  delta: number | null
  isBalanced: boolean | null
  tolerance: number
  note: string | null
}

export interface StatementMappingChecks {
  balance: StatementBalanceCheck
  counts: {
    movements: number
    drafts: number
    rejected: number
    needsReview: number
    possibleDuplicates: number
  }
  /** Códigos agregados (`balance_mismatch`, `possible_duplicate`, `low_confidence`, ...). */
  issues: string[]
  notes: string[]
}

export interface StatementParseResponse {
  importId: string
  status: StatementImportStatus
  accountId: string
  header: StatementHeader
  drafts: StatementDraft[]
  rejected: StatementRejectedMovement[]
  checks: StatementMappingChecks
}

/** Conteos agregados de una importación guardada (`GET /statement-imports`). */
export interface StatementImportCounts {
  movements: number
  drafts: number
  rejected: number
  needsReview: number
  possibleDuplicates: number
}

/** Fila del historial devuelta por `GET /statement-imports`. */
export interface StatementImportSummary {
  id: string
  accountId: string
  accountName: string | null
  status: StatementImportStatus
  bank: string | null
  currency: string | null
  accountNumberMasked: string | null
  last4: string | null
  periodFrom: string | null
  periodTo: string | null
  openingBalance: number | null
  closingBalance: number | null
  counts: StatementImportCounts
  balance: StatementBalanceCheck | null
  issues: string[]
  committedAt: string | null
  createdAt: string
  updatedAt: string
}

/**
 * Detalle de `GET /statement-imports/:id`. Incluye encabezado y borradores
 * completos, pero NO las filas rechazadas (solo `checks.counts.rejected`) ni
 * el PDF original: el backend no guarda el archivo.
 */
export interface StatementImportDetail extends StatementImportSummary {
  header: StatementHeader
  drafts: StatementDraft[]
  checks: StatementMappingChecks
  notes: string[]
  committedTransactionIds: string[] | null
}

/** Query de `GET /statement-imports` (hereda `pagina`, `registros` y `buscar`). */
export interface StatementImportFilters {
  pagina?: number
  registros?: number
  buscar?: string
  status?: StatementImportStatus
  accountId?: string
}

/** Corrección puntual reenviada en el commit. Solo se aplican valores "truthy". */
export interface StatementDraftOverride {
  index: number
  type?: CreateTransaction['type']
  accountId?: string
  destinationAccountId?: string
  categoryId?: string
  debtId?: string
  amount?: number
  date?: string
  concept?: string
  description?: string
  reference?: string
  paymentMethod?: CreateTransaction['paymentMethod']
  status?: CreateTransaction['status']
}

export interface StatementCommitPayload {
  overrides?: StatementDraftOverride[]
  allowPossibleDuplicates?: boolean
  skipInvalid?: boolean
}

export interface StatementCommitResponse {
  importId: string
  status: 'committed'
  created: number
  transactionIds: string[]
  skippedDuplicates: number[]
  skippedInvalid: Array<{ index: number, issues: string[] }>
}
