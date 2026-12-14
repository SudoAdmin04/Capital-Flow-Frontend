import type { components } from '~/types/api'
import { useApi } from '~/composables/useApi'

export interface DashboardExportQuery {
  year?: number
  month?: number
  granularity?: 'monthly' | 'quarterly' | 'annual'
  accountId?: string
  paymentMethod?: 'bank_transfer' | 'debit_card' | 'credit_card' | 'cash'
}

export interface TransactionsExportQuery {
  page?: number
  limit?: number
  from?: string
  to?: string
  type?: 'income' | 'expense' | 'transfer'
  status?: 'pending' | 'reconciled'
  paymentMethod?: 'bank_transfer' | 'debit_card' | 'credit_card' | 'cash'
  categoryId?: string
  accountId?: string
  search?: string
  order?: 'asc' | 'desc'
}

export function exportDashboardPdf(query?: DashboardExportQuery) {
  return useApi().api<Blob>('/exports/dashboard/pdf', {
    query: { ...(query ?? {}) },
    responseType: 'blob',
  })
}

export function exportDashboardXlsx(query?: DashboardExportQuery) {
  return useApi().api<Blob>('/exports/dashboard/xlsx', {
    query: { ...(query ?? {}) },
    responseType: 'blob',
  })
}

export function exportTransactionsPdf(query?: TransactionsExportQuery) {
  return useApi().api<Blob>('/exports/transactions/pdf', {
    query: { ...(query ?? {}) },
    responseType: 'blob',
  })
}

export function exportTransactionsXlsx(query?: TransactionsExportQuery) {
  return useApi().api<Blob>('/exports/transactions/xlsx', {
    query: { ...(query ?? {}) },
    responseType: 'blob',
  })
}
