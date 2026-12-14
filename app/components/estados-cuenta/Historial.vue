<script setup lang="ts">
import type { HistoryFilters } from '~/composables/useEstadosCuenta'
import type { StatementImportStatus, StatementImportSummary } from '~/types/statement-import'
import { formatDate, formatMoney } from '~/utils/format'
import { statementIssueLabel } from '~/utils/statement-import'

const props = withDefaults(defineProps<{
  items: StatementImportSummary[]
  total: number
  filtros: HistoryFilters
  loading?: boolean
  error?: string | null
  cuentas?: Array<{ value: string, label: string }>
  /** Oculta filtros y paginación para el resumen embebido en el analizador. */
  compact?: boolean
  /** ID de la importación que se está reabriendo (para el spinner del botón). */
  reopeningId?: string | null
  emptyTitle?: string
  emptyDescription?: string
}>(), {
  loading: false,
  error: null,
  cuentas: () => [],
  compact: false,
  reopeningId: null,
  emptyTitle: 'Sin estados de cuenta importados',
  emptyDescription: 'Cuando analices un PDF aparecerá aquí con su estado, periodo y conciliación.',
})

const emit = defineEmits<{
  filter: [patch: Partial<HistoryFilters>]
  reopen: [item: StatementImportSummary]
  refresh: []
}>()

const ESTADOS: Record<StatementImportStatus, { label: string, color: 'warning' | 'success' | 'error' }> = {
  parsed: { label: 'Pendiente de revisión', color: 'warning' },
  committed: { label: 'Confirmada', color: 'success' },
  failed: { label: 'Fallida', color: 'error' },
}

const ESTADO_OPTS = [
  { value: '', label: 'Todos los estados' },
  { value: 'parsed', label: 'Pendientes de revisión' },
  { value: 'committed', label: 'Confirmadas' },
  { value: 'failed', label: 'Fallidas' },
]

const CUENTA_OPTS = computed(() => [
  { value: '', label: 'Todas las cuentas' },
  ...props.cuentas,
])

const pageCount = computed(() => Math.max(1, Math.ceil(props.total / Math.max(1, props.filtros.registros))))

const busqueda = ref(props.filtros.buscar)
let searchTimer: ReturnType<typeof setTimeout> | undefined

watch(() => props.filtros.buscar, (value) => {
  if (value !== busqueda.value) busqueda.value = value
})

watch(busqueda, (value) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    const limpio = value.trim()
    if (limpio !== props.filtros.buscar) emit('filter', { buscar: limpio, pagina: 1 })
  }, 350)
})

onBeforeUnmount(() => clearTimeout(searchTimer))

function estado(status: StatementImportStatus) {
  return ESTADOS[status] ?? { label: status, color: 'neutral' as const }
}

function cuentaLabel(item: StatementImportSummary): string {
  const identificacion = item.accountNumberMasked ?? (item.last4 ? `••${item.last4}` : null)
  const nombre = item.accountName ?? 'Cuenta sin nombre'
  return identificacion ? `${nombre} · ${identificacion}` : nombre
}

function periodo(item: StatementImportSummary): string {
  if (!item.periodFrom && !item.periodTo) return 'Periodo no detectado'
  return `${formatDate(item.periodFrom)} → ${formatDate(item.periodTo)}`
}

function monto(item: StatementImportSummary, value: number | null): string {
  return formatMoney(value, item.currency || 'MXN')
}

function cambiarEstado(value: string) {
  emit('filter', { status: value as HistoryFilters['status'], pagina: 1 })
}

function cambiarCuenta(value: string) {
  emit('filter', { accountId: value, pagina: 1 })
}

function irPagina(pagina: number) {
  if (pagina < 1 || pagina > pageCount.value || props.loading) return
  emit('filter', { pagina })
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <!-- Filtros -->
    <div v-if="!compact" class="flex flex-col sm:flex-row sm:items-center gap-2">
      <UInput
        v-model="busqueda"
        placeholder="Buscar por banco, cuenta, titular o periodo…"
        leading-icon="i-lucide-search"
        size="md"
        class="w-full sm:w-80"
        :disabled="loading"
      >
        <template v-if="busqueda" #trailing>
          <UButton
            color="neutral"
            variant="link"
            size="xs"
            icon="i-lucide-x"
            :padded="false"
            aria-label="Limpiar búsqueda"
            @click="busqueda = ''"
          />
        </template>
      </UInput>

      <USelect
        :model-value="filtros.status"
        :items="ESTADO_OPTS"
        size="md"
        class="w-full sm:w-56"
        :disabled="loading"
        @update:model-value="cambiarEstado(String($event ?? ''))"
      />

      <USelect
        :model-value="filtros.accountId"
        :items="CUENTA_OPTS"
        size="md"
        class="w-full sm:w-56"
        :disabled="loading"
        @update:model-value="cambiarCuenta(String($event ?? ''))"
      />

      <UButton
        color="neutral"
        variant="soft"
        icon="i-lucide-refresh-cw"
        label="Actualizar"
        class="sm:ml-auto"
        :loading="loading"
        @click="emit('refresh')"
      />
    </div>

    <UAlert
      v-if="error"
      color="error"
      variant="soft"
      icon="i-lucide-triangle-alert"
      title="No se pudo cargar el historial"
      :description="error"
    >
      <template #actions>
        <UButton color="error" variant="solid" size="xs" label="Reintentar" @click="emit('refresh')" />
      </template>
    </UAlert>

    <AppSkeleton v-if="loading && !items.length" :rows="2" :lines="3" />

    <AppEmpty
      v-else-if="!items.length"
      icon="i-lucide-archive"
      :title="emptyTitle"
      :description="emptyDescription"
    />

    <div v-else class="flex flex-col divide-y divide-white/5">
      <article
        v-for="item in items"
        :key="item.id"
        class="flex flex-col gap-3 py-4 first:pt-0 last:pb-0"
      >
        <div class="flex flex-wrap items-start gap-3">
          <span class="flex items-center justify-center size-10 rounded-xl bg-white/5 text-white/50 shrink-0">
            <UIcon name="i-lucide-file-text" class="size-5" />
          </span>

          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <p class="text-sm font-semibold text-white truncate">
                {{ item.bank || 'Banco no detectado' }}
              </p>
              <UBadge :color="estado(item.status).color" variant="soft" size="sm">
                {{ estado(item.status).label }}
              </UBadge>
            </div>
            <p class="text-xs text-white/55 truncate">{{ cuentaLabel(item) }}</p>
            <p class="text-xs text-white/40">
              {{ periodo(item) }} · Creada el {{ formatDate(item.createdAt) }}
            </p>
          </div>

          <div class="flex flex-col items-end gap-0.5 shrink-0">
            <p class="text-sm font-semibold text-white">
              {{ item.counts.drafts }} {{ item.counts.drafts === 1 ? 'movimiento' : 'movimientos' }}
            </p>
            <p class="text-xs text-white/40">
              {{ item.counts.movements }} leídos · {{ item.counts.rejected }} descartados
            </p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <span class="inline-flex items-center gap-1 rounded-md bg-white/5 px-2 py-1 text-xs text-white/55">
            <UIcon name="i-lucide-wallet" class="size-3.5" />
            Inicial {{ monto(item, item.openingBalance) }}
          </span>
          <span class="inline-flex items-center gap-1 rounded-md bg-white/5 px-2 py-1 text-xs text-white/55">
            <UIcon name="i-lucide-wallet-cards" class="size-3.5" />
            Final {{ monto(item, item.closingBalance) }}
          </span>

          <UBadge v-if="item.balance?.isBalanced === false" color="warning" variant="soft" size="sm">
            Saldos no cuadran
          </UBadge>
          <UBadge v-if="item.counts.needsReview" color="info" variant="soft" size="sm">
            {{ item.counts.needsReview }} por revisar
          </UBadge>
          <UBadge v-if="item.counts.possibleDuplicates" color="warning" variant="soft" size="sm">
            {{ item.counts.possibleDuplicates }}
            {{ item.counts.possibleDuplicates === 1 ? 'posible duplicado' : 'posibles duplicados' }}
          </UBadge>

          <span
            v-for="code in item.issues.slice(0, 2)"
            :key="code"
            class="text-xs text-white/35"
          >
            {{ statementIssueLabel(code) }}
          </span>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2">
          <p class="text-xs text-white/35">
            <template v-if="item.status === 'committed' && item.committedAt">
              Confirmada el {{ formatDate(item.committedAt) }}
            </template>
            <template v-else-if="item.status === 'failed'">
              El análisis falló; vuelve a subir el PDF para intentarlo de nuevo.
            </template>
            <template v-else>
              Borrador guardado; puedes retomar la revisión cuando quieras.
            </template>
          </p>

          <UButton
            v-if="item.status === 'parsed'"
            color="primary"
            variant="soft"
            size="xs"
            icon="i-lucide-rotate-ccw"
            label="Reabrir revisión"
            :loading="reopeningId === item.id"
            @click="emit('reopen', item)"
          />
        </div>
      </article>
    </div>

    <div v-if="!compact && total > 0" class="flex flex-wrap items-center justify-between gap-2 pt-1">
      <p class="text-xs text-white/40">
        {{ total }} {{ total === 1 ? 'importación' : 'importaciones' }} · página
        {{ filtros.pagina }} de {{ pageCount }}
      </p>
      <div class="flex items-center gap-2">
        <UButton
          color="neutral"
          variant="soft"
          size="xs"
          icon="i-lucide-chevron-left"
          label="Anterior"
          :disabled="filtros.pagina <= 1 || loading"
          @click="irPagina(filtros.pagina - 1)"
        />
        <UButton
          color="neutral"
          variant="soft"
          size="xs"
          trailing-icon="i-lucide-chevron-right"
          label="Siguiente"
          :disabled="filtros.pagina >= pageCount || loading"
          @click="irPagina(filtros.pagina + 1)"
        />
      </div>
    </div>
  </div>
</template>
