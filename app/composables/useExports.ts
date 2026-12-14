import {
  exportDashboardPdf,
  exportDashboardXlsx,
  exportTransactionsPdf,
  exportTransactionsXlsx,
  type DashboardExportQuery,
  type TransactionsExportQuery,
} from '~/services/exports.service'
import { getApiMessage } from '~/utils/api-error'

export const useExports = () => {
  const toast = useToast()
  const loadingPdf = ref(false)
  const loadingXlsx = ref(false)
  const error = ref<string | null>(null)

  function downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  async function downloadDashboardPdf(query?: DashboardExportQuery, filename = 'dashboard.pdf') {
    loadingPdf.value = true
    error.value = null
    try {
      const blob = await exportDashboardPdf(query)
      downloadBlob(blob, filename)
      toast.add({ title: 'Éxito', description: 'PDF del dashboard descargado correctamente', color: 'success', icon: 'i-lucide-check' })
    }
    catch (e: unknown) {
      error.value = getApiMessage(e, 'Error al exportar el dashboard a PDF')
      toast.add({ title: 'Error', description: error.value, color: 'error', icon: 'i-lucide-triangle-alert' })
    }
    finally {
      loadingPdf.value = false
    }
  }

  async function downloadDashboardXlsx(query?: DashboardExportQuery, filename = 'dashboard.xlsx') {
    loadingXlsx.value = true
    error.value = null
    try {
      const blob = await exportDashboardXlsx(query)
      downloadBlob(blob, filename)
      toast.add({ title: 'Éxito', description: 'Excel del dashboard descargado correctamente', color: 'success', icon: 'i-lucide-check' })
    }
    catch (e: unknown) {
      error.value = getApiMessage(e, 'Error al exportar el dashboard a Excel')
      toast.add({ title: 'Error', description: error.value, color: 'error', icon: 'i-lucide-triangle-alert' })
    }
    finally {
      loadingXlsx.value = false
    }
  }

  async function downloadTransactionsPdf(query?: TransactionsExportQuery, filename = 'transacciones.pdf') {
    loadingPdf.value = true
    error.value = null
    try {
      const blob = await exportTransactionsPdf(query)
      downloadBlob(blob, filename)
      toast.add({ title: 'Éxito', description: 'PDF de transacciones descargado correctamente', color: 'success', icon: 'i-lucide-check' })
    }
    catch (e: unknown) {
      error.value = getApiMessage(e, 'Error al exportar transacciones a PDF')
      toast.add({ title: 'Error', description: error.value, color: 'error', icon: 'i-lucide-triangle-alert' })
    }
    finally {
      loadingPdf.value = false
    }
  }

  async function downloadTransactionsXlsx(query?: TransactionsExportQuery, filename = 'transacciones.xlsx') {
    loadingXlsx.value = true
    error.value = null
    try {
      const blob = await exportTransactionsXlsx(query)
      downloadBlob(blob, filename)
      toast.add({ title: 'Éxito', description: 'Excel de transacciones descargado correctamente', color: 'success', icon: 'i-lucide-check' })
    }
    catch (e: unknown) {
      error.value = getApiMessage(e, 'Error al exportar transacciones a Excel')
      toast.add({ title: 'Error', description: error.value, color: 'error', icon: 'i-lucide-triangle-alert' })
    }
    finally {
      loadingXlsx.value = false
    }
  }

  return {
    loadingPdf,
    loadingXlsx,
    error,
    downloadDashboardPdf,
    downloadDashboardXlsx,
    downloadTransactionsPdf,
    downloadTransactionsXlsx,
  }
}
