<script setup lang="ts">
import type { Account } from '~/services/accounts.service'
import type {
  StatementBalanceCheck,
  StatementHeader,
  StatementRejectedMovement,
} from '~/types/statement-import'
import { formatDate, formatMoney } from '~/utils/format'
import { statementIssueLabel } from '~/utils/statement-import'

const props = defineProps<{
  header: StatementHeader | null
  balance: StatementBalanceCheck | null
  cuenta: Account | null
  moneda: string
  rechazados: StatementRejectedMovement[]
  notas: string[]
  evaluados: number
  descartados: number
}>()

const periodo = computed(() => {
  const h = props.header
  if (!h?.periodFrom && !h?.periodTo) return 'No detectado'
  return `${formatDate(h?.periodFrom)} → ${formatDate(h?.periodTo)}`
})

const identificacionCuenta = computed(() => {
  const h = props.header
  const partes = [h?.accountNumberMasked, h?.last4 ? `••${h.last4}` : null, h?.clabe ? `CLABE ${h.clabe}` : null]
    .filter(Boolean)
  return partes.length ? partes.join(' · ') : (props.cuenta?.name ?? 'No detectada')
})

const mostrarRechazados = ref(false)

const estadoSaldo = computed(() => {
  const b = props.balance
  if (!b || b.isBalanced == null) {
    return {
      color: 'warning' as const,
      icon: 'i-lucide-help-circle',
      title: 'No se pudo conciliar el periodo',
      description: b?.note ?? 'El documento no muestra saldo inicial y final comparables.',
    }
  }
  if (b.isBalanced) {
    return {
      color: 'success' as const,
      icon: 'i-lucide-badge-check',
      title: 'Saldos del periodo conciliados',
      description: b.note ?? 'Saldo inicial + entradas − salidas coincide con el saldo final.',
    }
  }
  return {
    color: 'error' as const,
    icon: 'i-lucide-triangle-alert',
    title: 'Descuadre en los saldos del periodo',
    description: `Calculado ${formatMoney(b.computedClosingBalance, props.moneda)} vs. documento ${formatMoney(b.closingBalance, props.moneda)} · diferencia ${formatMoney(b.delta, props.moneda)}. ${b.note ?? ''}`.trim(),
  }
})

const metadatos = computed(() => {
  const h = props.header
  return [
    { label: 'Banco / institución', value: h?.bank || props.cuenta?.institution || 'No detectado', icon: 'i-lucide-building-2' },
    { label: 'Cuenta', value: identificacionCuenta.value, icon: 'i-lucide-credit-card' },
    { label: 'Titular', value: h?.holderName || '—', icon: 'i-lucide-user' },
    { label: 'Moneda', value: h?.currency || props.moneda, icon: 'i-lucide-coins' },
    { label: 'Periodo', value: periodo.value, icon: 'i-lucide-calendar-range' },
    { label: 'Movimientos', value: `${props.evaluados} revisables · ${props.descartados} descartados`, icon: 'i-lucide-list' },
  ]
})

const saldos = computed(() => [
  {
    label: 'Saldo inicial',
    value: props.balance?.openingBalance != null ? formatMoney(props.balance.openingBalance, props.moneda) : '—',
    tone: 'text-white',
  },
  {
    label: 'Saldo final (documento)',
    value: props.balance?.closingBalance != null ? formatMoney(props.balance.closingBalance, props.moneda) : '—',
    tone: 'text-white',
  },
  {
    label: 'Saldo final (calculado)',
    value: props.balance?.computedClosingBalance != null ? formatMoney(props.balance.computedClosingBalance, props.moneda) : '—',
    tone: props.balance?.isBalanced === false ? 'text-red-400' : 'text-emerald-400',
  },
])
</script>

<template>
  <div class="flex flex-col gap-4">
    <UCard
      class="border border-white/10"
      :ui="{
        header: 'py-3.5 px-5 border-b border-white/10 bg-white/[0.02]',
        body: 'p-4 sm:p-5 flex flex-col gap-5',
      }"
    >
      <template #header>
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <span class="flex items-center justify-center p-2 rounded-lg bg-white/5 text-white/70 shrink-0">
              <UIcon name="i-lucide-scan-line" class="size-5" />
            </span>
            <div class="min-w-0">
              <h2 class="text-sm font-bold text-white tracking-wide truncate">Resumen detectado</h2>
              <p class="text-xs text-white/45 truncate">{{ cuenta?.name || 'Cuenta sin identificar' }}</p>
            </div>
          </div>
          <UBadge v-if="header?.currency" color="primary" variant="subtle" size="sm" class="font-semibold shrink-0">
            {{ header.currency }}
          </UBadge>
        </div>
      </template>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
        <div v-for="item in metadatos" :key="item.label" class="flex items-start gap-2.5 min-w-0">
          <UIcon :name="item.icon" class="size-4 text-white/30 mt-0.5 shrink-0" />
          <div class="min-w-0">
            <p class="text-[11px] uppercase tracking-widest text-white/40 font-semibold">{{ item.label }}</p>
            <p class="text-sm text-white/85 font-medium truncate" :title="item.value">{{ item.value }}</p>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div
          v-for="saldo in saldos"
          :key="saldo.label"
          class="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3"
        >
          <p class="text-[11px] uppercase tracking-widest text-white/40 font-semibold">{{ saldo.label }}</p>
          <p class="text-lg font-bold tracking-tight" :class="saldo.tone">{{ saldo.value }}</p>
        </div>
      </div>

      <UAlert
        :color="estadoSaldo.color"
        variant="soft"
        :icon="estadoSaldo.icon"
        :title="estadoSaldo.title"
        :description="estadoSaldo.description"
      />
    </UCard>

    <UAlert
      v-if="rechazados.length"
      color="warning"
      variant="soft"
      icon="i-lucide-filter-x"
      :title="`${rechazados.length} ${rechazados.length === 1 ? 'fila descartada' : 'filas descartadas'} al leer el documento`"
    >
      <template #description>
        <p class="text-xs text-white/70">No se importarán. Revisa que no falte información en el PDF.</p>
      </template>
      <template #actions>
        <UButton
          color="warning"
          variant="ghost"
          size="xs"
          :label="mostrarRechazados ? 'Ocultar' : 'Ver detalle'"
          :trailing-icon="mostrarRechazados ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
          @click="mostrarRechazados = !mostrarRechazados"
        />
      </template>
    </UAlert>

    <UCard
      v-if="rechazados.length && mostrarRechazados"
      class="border border-white/10"
      :ui="{ body: 'p-0 divide-y divide-white/5' }"
    >
      <div
        v-for="fila in rechazados"
        :key="`${fila.index}-${fila.rawConcept}`"
        class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5"
      >
        <div class="min-w-0">
          <p class="text-sm text-white/80 truncate">{{ fila.rawConcept || 'Sin concepto' }}</p>
          <p class="text-xs text-white/40">{{ formatDate(fila.date) }} · {{ statementIssueLabel(fila.reason) }}</p>
        </div>
        <span class="text-sm font-semibold text-white/60 whitespace-nowrap">{{ formatMoney(fila.amount, moneda) }}</span>
      </div>
    </UCard>

    <UAlert
      v-if="notas.length"
      color="info"
      variant="soft"
      icon="i-lucide-notebook-pen"
      title="Notas del análisis"
    >
      <template #description>
        <ul class="list-disc pl-4 space-y-1 text-xs text-white/70">
          <li v-for="nota in notas" :key="nota">{{ nota }}</li>
        </ul>
      </template>
    </UAlert>
  </div>
</template>
