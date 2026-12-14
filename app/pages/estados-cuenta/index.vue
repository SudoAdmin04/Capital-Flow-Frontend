<script setup lang="ts">
import type { HistoryFilters } from '~/composables/useEstadosCuenta'
import type { StatementImportSummary } from '~/types/statement-import'
import { formatMoney } from '~/utils/format'

useHead({ title: 'Estados de cuenta' })

const route = useRoute()
const router = useRouter()

/** `reactive()` desenvuelve los refs: el template usa `estados.filas`, no `estados.filas.value`. */
const estados = reactive(useEstadosCuenta())

onMounted(async () => {
  const tareas: Promise<unknown>[] = []
  if (!estados.cuentas.length && !estados.loadingCatalogos) tareas.push(estados.loadCatalogos())
  tareas.push(estados.cargarHistorial({ pagina: 1, registros: 5 }))
  await Promise.allSettled(tareas)

  // Deep link `/estados-cuenta?importacion=<id>`: retoma la revisión guardada.
  const importId = route.query.importacion
  if (typeof importId === 'string' && importId) {
    await estados.abrirImportacion(importId)
    const query = { ...route.query }
    delete query.importacion
    await router.replace({ query })
  }
})

async function cambiarFiltrosHistorial(patch: Partial<HistoryFilters>) {
  await estados.cargarHistorial(patch)
}

async function reabrirImportacion(item: StatementImportSummary) {
  await estados.abrirImportacion(item.id)
}

const hayRevision = computed(() => !!estados.resultado && !estados.commitResult)

const stats = computed(() => [
  {
    label: 'Movimientos detectados',
    value: String(estados.resumen.borradores),
    sub: `${estados.resumen.rechazados} descartados · ${estados.resumen.detectados} leídos`,
    icon: 'i-lucide-list-checks',
    tone: 'primary' as const,
  },
  {
    label: 'Requieren revisión',
    value: String(estados.resumen.requierenRevision),
    sub: 'Confianza baja, subcuentas o categoría dudosa',
    icon: 'i-lucide-flag',
    tone: estados.resumen.requierenRevision ? 'warning' as const : 'success' as const,
  },
  {
    label: 'Posibles duplicados',
    value: String(estados.resumen.duplicados),
    sub: estados.permitirDuplicados ? 'Se incluirán al confirmar' : 'Se omiten al confirmar',
    icon: 'i-lucide-copy',
    tone: estados.resumen.duplicados ? 'warning' as const : 'neutral' as const,
  },
  {
    label: 'Monto válido',
    value: formatMoney(estados.resumen.totalValido, estados.moneda),
    sub: `${estados.resumen.conErrores} con errores por corregir`,
    icon: 'i-lucide-circle-dollar-sign',
    tone: estados.resumen.conErrores ? 'danger' as const : 'success' as const,
  },
])

const deseleccionados = computed(() => estados.filas.filter(f => !f.selected).length)

const internos = computed(() =>
  estados.filas.filter(f => f.source.kind === 'TRANSFER_INTERNAL' || f.source.kind === 'CARD_PAYMENT').length,
)

const todosSeleccionados = computed(() =>
  estados.filas.length > 0 && estados.filas.every(f => f.selected),
)

const tipoBulk = computed(() => {
  const conCategoria = estados.filas.filter(f => f.selected && f.type !== 'transfer')
  return conCategoria[0]?.type ?? 'expense'
})

const categoriasBulk = computed(() => estados.categoriasPara(tipoBulk.value))

function limpiarFiltros() {
  Object.assign(estados.filtros, { search: '', needsReview: false, duplicates: false, internal: false })
}
</script>

<template>
  <div class="space-y-6">
    <AppToolbar
      title="Estados de cuenta"
      description="Sube un PDF bancario, revisa los movimientos detectados y regístralos"
      hide-search
    >
      <template #actions>
        <UButton
          to="/estados-cuenta/historial"
          color="neutral"
          variant="soft"
          icon="i-lucide-history"
          label="Historial"
        />
      </template>
    </AppToolbar>

    <!-- Abriendo una importación guardada -->
    <UCard
      v-if="estados.cargandoImportacion && !estados.resultado"
      class="border border-white/10"
      :ui="{ body: 'p-8 sm:p-12 flex flex-col items-center text-center gap-4' }"
    >
      <span class="flex items-center justify-center size-14 rounded-2xl bg-primary-500/10 text-primary-400">
        <UIcon name="i-lucide-loader-circle" class="size-8 animate-spin" />
      </span>
      <div class="flex flex-col gap-1">
        <h2 class="text-lg font-semibold text-white">Abriendo importación guardada…</h2>
        <p class="text-sm text-white/50 max-w-md">
          Recuperando encabezado, borradores y conciliación para retomar la revisión.
        </p>
      </div>
    </UCard>

    <!-- Resultado del commit -->
    <EstadosCuentaResultado
      v-else-if="estados.commitResult"
      :result="estados.commitResult"
      :import-id="estados.resultado?.importId ?? ''"
      :conciliados="estados.marcarConciliados"
      @reset="estados.reset"
    />

    <!-- Revisión de borradores -->
    <template v-else-if="hayRevision">
      <section class="space-y-3">
        <div class="flex items-center gap-2">
          <UIcon name="i-lucide-chart-column" class="size-4 text-white/50 shrink-0" />
          <h2 class="text-sm font-bold text-white tracking-wide">Resumen del análisis</h2>
        </div>
        <AppStatCards :stats="stats" :columns="4" />
      </section>

      <EstadosCuentaResumen
        :header="estados.resultado?.header ?? null"
        :balance="estados.balance"
        :cuenta="estados.cuentaDelEstado"
        :moneda="estados.moneda"
        :rechazados="estados.rechazados"
        :notas="estados.notasModelo"
        :evaluados="estados.resumen.borradores"
        :descartados="estados.resumen.rechazados"
      />

      <UAlert
        v-if="estados.alertas.includes('low_confidence') || estados.alertas.includes('sub_account_movement')"
        color="warning"
        variant="soft"
        icon="i-lucide-eye"
        title="Hay movimientos que conviene revisar a mano"
        description="Algunas filas se leyeron con confianza baja o pertenecen a subcuentas/cajitas. Verifica concepto, tipo y categoría antes de confirmar."
      />

      <EstadosCuentaFilters
        :filtros="estados.filtros"
        :total="estados.filas.length"
        :visibles="estados.filasFiltradas.length"
        :revision="estados.resumen.requierenRevision"
        :duplicados="estados.resumen.duplicados"
        :internos="internos"
        :activos="estados.filtrosActivos"
        @clear="limpiarFiltros"
      />

      <EstadosCuentaDraftsTable
        :rows="estados.filasFiltradas"
        :errores="estados.erroresPorFila"
        :cuentas="estados.cuentaOpts"
        :deudas="estados.deudaOpts"
        :todas-categorias="categoriasBulk"
        :categorias-para="estados.categoriasPara"
        :moneda="estados.moneda"
        :todos-seleccionados="todosSeleccionados"
        :seleccionados="estados.resumen.seleccionados"
        :total="estados.filas.length"
        @toggle-all="estados.toggleTodas"
        @toggle="(row, value) => estados.toggleFila(row, value)"
        @expand="estados.toggleExpandida"
        @change-type="(row, tipo) => estados.setTipo(row, tipo)"
        @bulk-category="estados.aplicarCategoriaMasiva"
      />

      <UCard
        class="border border-white/10"
        :ui="{ body: 'p-4 sm:p-5 flex flex-col gap-4' }"
      >
        <div class="flex flex-wrap items-center gap-x-6 gap-y-3">
          <USwitch v-model="estados.permitirDuplicados" label="Incluir posibles duplicados" />
          <USwitch v-model="estados.omitirInvalidos" label="Permitir omitir inválidos" />
          <USwitch v-model="estados.marcarConciliados" label="Marcar como conciliados" />
        </div>

        <UAlert
          v-if="deseleccionados > 0"
          color="info"
          variant="soft"
          icon="i-lucide-info"
          :title="`${deseleccionados} ${deseleccionados === 1 ? 'movimiento desmarcado' : 'movimientos desmarcados'}`"
          description="El backend confirma la importación completa: los movimientos desmarcados también se registran. La selección sirve para aplicar cambios en masa; para excluirlos necesitas corregir el borrador o esperar el soporte de índices en el commit."
        />

        <UAlert
          v-if="estados.omitidasEnCommit > 0"
          color="warning"
          variant="soft"
          icon="i-lucide-filter-x"
          :title="`${estados.omitidasEnCommit} ${estados.omitidasEnCommit === 1 ? 'movimiento podría no registrarse' : 'movimientos podrían no registrarse'}`"
          description="Los posibles duplicados se omiten salvo que los incluyas. En las filas con errores solo se envían los campos válidos: el resto conserva el valor leído del documento y el backend descarta lo que no pueda validar."
        />

        <UAlert
          v-if="estados.commitError"
          color="error"
          variant="soft"
          icon="i-lucide-triangle-alert"
          title="No se pudo confirmar"
          :description="estados.commitError"
        />

        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p class="text-xs text-white/50">
            Se registrarán
            <span class="font-semibold text-white">{{ estados.registrara }}</span>
            de {{ estados.filas.length }} movimientos.
            <span v-if="estados.resumen.conErrores" class="text-amber-300/80">
              {{ estados.resumen.conErrores }} con errores por corregir.
            </span>
          </p>
          <div class="flex flex-col sm:flex-row gap-2">
            <UButton
              color="neutral"
              variant="outline"
              icon="i-lucide-x"
              label="Descartar análisis"
              :disabled="estados.committing"
              @click="estados.reset"
            />
            <UButton
              color="primary"
              variant="solid"
              icon="i-lucide-check"
              label="Confirmar y registrar movimientos"
              :loading="estados.committing"
              :disabled="!estados.puedeConfirmar"
              @click="estados.confirmar"
            />
          </div>
        </div>
      </UCard>
    </template>

    <!-- Subida + historial reciente -->
    <template v-else>
      <div class="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-4 items-start">
        <UCard
          v-if="estados.parsing"
        class="border border-white/10"
        :ui="{ body: 'p-8 sm:p-12 flex flex-col items-center text-center gap-4' }"
      >
        <span class="flex items-center justify-center size-14 rounded-2xl bg-primary-500/10 text-primary-400">
          <UIcon name="i-lucide-loader-circle" class="size-8 animate-spin" />
        </span>
        <div class="flex flex-col gap-1">
          <h2 class="text-lg font-semibold text-white">Subiendo archivo y extrayendo movimientos…</h2>
          <p class="text-sm text-white/50 max-w-md">
            Estamos leyendo el PDF, identificando banco, periodo y saldos, y mapeando cada movimiento.
            Puede tardar unos segundos.
          </p>
        </div>
        <div class="w-56 h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div class="h-full w-1/3 rounded-full bg-primary-400 animate-pulse" />
        </div>
      </UCard>

      <EstadosCuentaUploader
        v-else
        :file="estados.archivo"
        :cuentas="estados.cuentaOpts"
        :loading="estados.parsing"
        :error="estados.parseError"
        :loading-catalogos="estados.loadingCatalogos"
        :account-id="estados.cuentaDestino"
        :holder-name="estados.titular"
        :include-sub-accounts="estados.incluirSubcuentas"
        @change-file="estados.setArchivo"
        @update:account-id="estados.cuentaDestino = $event ?? ''"
        @update:holder-name="estados.titular = $event"
        @update:include-sub-accounts="estados.incluirSubcuentas = $event"
        @submit="estados.analizar"
      />

      <aside class="flex flex-col gap-4 min-w-0">
        <UAlert
          v-if="estados.catalogosError"
          color="error"
          variant="soft"
          icon="i-lucide-triangle-alert"
          title="No se pudieron cargar los catálogos"
          :description="estados.catalogosError"
        >
          <template #actions>
            <UButton color="error" variant="solid" size="xs" label="Reintentar" @click="estados.loadCatalogos" />
          </template>
        </UAlert>

        <UCard class="border border-white/10" :ui="{ body: 'p-5 flex flex-col gap-4' }">
          <div class="flex items-center gap-2">
            <UIcon name="i-lucide-sparkles" class="size-4 text-primary-400 shrink-0" />
            <h2 class="text-sm font-bold text-white tracking-wide">Cómo funciona</h2>
          </div>
          <ol class="flex flex-col gap-3">
            <li v-for="(paso, i) in [
              'Sube el PDF del estado de cuenta. Si no indicas la cuenta, la detectamos por CLABE, últimos 4 o institución.',
              'El análisis extrae encabezado, saldos y movimientos, y sugiere tipo y categoría.',
              'Revisa las filas marcadas, corrige lo necesario y confirma para crear las transacciones.',
            ]" :key="i" class="flex gap-3">
              <span class="flex items-center justify-center size-6 rounded bg-primary/10 text-primary text-xs font-bold shrink-0">{{ i + 1 }}</span>
              <p class="text-xs text-white/60 leading-relaxed">{{ paso }}</p>
            </li>
          </ol>
        </UCard>

        <UCard class="border border-white/10" :ui="{ body: 'p-5 flex flex-col gap-3' }">
          <div class="flex items-center gap-2">
            <UIcon name="i-lucide-shield-check" class="size-4 text-emerald-400 shrink-0" />
            <h2 class="text-sm font-bold text-white tracking-wide">Buenas prácticas</h2>
          </div>
          <ul class="list-disc pl-4 space-y-1.5 text-xs text-white/55">
            <li>El documento debe incluir el periodo y los saldos para conciliar.</li>
            <li>Los duplicados se omiten salvo que los permitas al confirmar.</li>
            <li>Nada se guarda hasta que confirmes: el análisis es solo un borrador.</li>
          </ul>
        </UCard>
      </aside>
      </div>

      <UCard class="border border-white/10" :ui="{ body: 'p-4 sm:p-6 flex flex-col gap-4' }">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <UIcon name="i-lucide-history" class="size-4 text-white/50 shrink-0" />
            <h2 class="text-sm font-bold text-white tracking-wide">Importaciones recientes</h2>
            <UBadge v-if="estados.historialTotal" color="neutral" variant="soft" size="sm">
              {{ estados.historialTotal }}
            </UBadge>
          </div>
          <div class="flex items-center gap-2">
            <UButton
              color="neutral"
              variant="ghost"
              size="xs"
              icon="i-lucide-refresh-cw"
              label="Actualizar"
              :loading="estados.historialLoading"
              @click="estados.cargarHistorial({ pagina: 1, registros: 5 })"
            />
            <UButton
              to="/estados-cuenta/historial"
              color="primary"
              variant="soft"
              size="xs"
              trailing-icon="i-lucide-arrow-right"
              label="Ver historial completo"
            />
          </div>
        </div>

        <EstadosCuentaHistorial
          compact
          :items="estados.historial"
          :total="estados.historialTotal"
          :filtros="estados.historialFiltros"
          :loading="estados.historialLoading"
          :error="estados.historialError"
          :cuentas="estados.cuentaOpts"
          :reopening-id="null"
          empty-title="Aún no hay importaciones guardadas"
          empty-description="El análisis de cada PDF queda guardado aquí; los pendientes se pueden reabrir para revisarlos."
          @filter="cambiarFiltrosHistorial"
          @refresh="estados.cargarHistorial({ pagina: 1, registros: 5 })"
          @reopen="reabrirImportacion"
        />
      </UCard>
    </template>
  </div>
</template>
