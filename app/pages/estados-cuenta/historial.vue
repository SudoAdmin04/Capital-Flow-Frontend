<script setup lang="ts">
import type { HistoryFilters } from '~/composables/useEstadosCuenta'
import type { StatementImportSummary } from '~/types/statement-import'

useHead({ title: 'Historial de estados de cuenta' })

const router = useRouter()
/** `reactive()` desenvuelve los refs del composable para el template. */
const estados = reactive(useEstadosCuenta())

onMounted(() => {
  if (!estados.cuentas.length && !estados.loadingCatalogos) {
    estados.loadCatalogos()
  }
  estados.cargarHistorial()
})

function cambiarFiltros(patch: Partial<HistoryFilters>) {
  estados.cargarHistorial(patch)
}

function reabrir(item: StatementImportSummary) {
  router.push({ path: '/estados-cuenta', query: { importacion: item.id } })
}
</script>

<template>
  <div class="space-y-6">
    <AppToolbar
      title="Historial de estados de cuenta"
      description="Consultas guardadas: estado, periodo, saldos y conciliación de cada importación"
      hide-search
    >
      <template #actions>
        <UButton
          to="/estados-cuenta"
          color="primary"
          variant="soft"
          icon="i-lucide-file-up"
          label="Analizar estado de cuenta"
        />
      </template>
    </AppToolbar>

    <UCard class="border border-white/10" :ui="{ body: 'p-4 sm:p-6' }">
      <EstadosCuentaHistorial
        :items="estados.historial"
        :total="estados.historialTotal"
        :filtros="estados.historialFiltros"
        :loading="estados.historialLoading"
        :error="estados.historialError"
        :cuentas="estados.cuentaOpts"
        :reopening-id="null"
        empty-title="Aún no hay estados de cuenta importados"
        empty-description="Analiza tu primer PDF y aquí verás su estado, periodo, saldos y conciliación."
        @filter="cambiarFiltros"
        @refresh="estados.cargarHistorial()"
        @reopen="reabrir"
      />
    </UCard>
  </div>
</template>
