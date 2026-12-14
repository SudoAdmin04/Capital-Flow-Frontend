<script setup lang="ts">
import type { StatementCommitResponse } from '~/types/statement-import'
import { statementIssueLabel } from '~/utils/statement-import'

const props = defineProps<{
  result: StatementCommitResponse
  importId: string
  conciliados?: boolean
}>()

const emit = defineEmits<{ reset: [] }>()

const omitidos = computed(() =>
  props.result.skippedDuplicates.length + props.result.skippedInvalid.length,
)

const detalleInvalidos = computed(() =>
  props.result.skippedInvalid.map(item => ({
    index: item.index,
    issues: item.issues.map(statementIssueLabel),
  })),
)
</script>

<template>
  <UCard
    class="border border-white/10"
    :ui="{ body: 'p-6 sm:p-8 flex flex-col gap-6' }"
  >
    <div class="flex flex-col items-center text-center gap-3">
      <span class="flex items-center justify-center size-14 rounded-2xl bg-emerald-500/10 text-emerald-400">
        <UIcon name="i-lucide-circle-check-big" class="size-8" />
      </span>
      <div class="flex flex-col gap-1">
        <h2 class="text-xl font-semibold text-white">Importación confirmada</h2>
        <p class="text-sm text-white/50">
          {{ result.created }} {{ result.created === 1 ? 'movimiento registrado' : 'movimientos registrados' }} en tus finanzas.
          <template v-if="conciliados">Quedaron marcados como conciliados.</template>
        </p>
      </div>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div class="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
        <p class="text-[11px] uppercase tracking-widest text-white/40 font-semibold">Creados</p>
        <p class="text-2xl font-bold text-emerald-400">{{ result.created }}</p>
      </div>
      <div class="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
        <p class="text-[11px] uppercase tracking-widest text-white/40 font-semibold">Duplicados omitidos</p>
        <p class="text-2xl font-bold text-white">{{ result.skippedDuplicates.length }}</p>
      </div>
      <div class="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
        <p class="text-[11px] uppercase tracking-widest text-white/40 font-semibold">Inválidos omitidos</p>
        <p class="text-2xl font-bold text-white">{{ result.skippedInvalid.length }}</p>
      </div>
    </div>

    <UAlert
      v-if="!result.created"
      color="warning"
      variant="soft"
      icon="i-lucide-info"
      title="No se creó ningún movimiento"
      description="Todos los borradores eran duplicados o inválidos. Revisa el documento o permite duplicados antes de reintentar."
    />

    <div v-if="result.skippedDuplicates.length" class="rounded-xl border border-amber-400/20 bg-amber-500/[0.04] px-4 py-3">
      <p class="text-xs font-semibold uppercase tracking-widest text-amber-300/60 mb-2">Posibles duplicados omitidos</p>
      <p class="text-xs text-white/60">
        Borradores #{{ result.skippedDuplicates.join(', #') }}. Activa «Incluir posibles duplicados» y reintenta si de verdad quieres registrarlos.
      </p>
    </div>

    <div v-if="detalleInvalidos.length" class="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
      <p class="text-xs font-semibold uppercase tracking-widest text-white/40 mb-2">Borradores omitidos</p>
      <ul class="space-y-1.5">
        <li v-for="item in detalleInvalidos" :key="item.index" class="text-xs text-white/60">
          <span class="font-semibold text-white/80">#{{ item.index }}</span> · {{ item.issues.join(' · ') }}
        </li>
      </ul>
    </div>

    <p class="text-xs text-white/35">
      Importación <span class="font-mono text-white/50">{{ importId }}</span>
      <template v-if="omitidos"> · {{ omitidos }} movimientos no se registraron</template>
    </p>

    <div class="flex flex-col sm:flex-row sm:justify-end gap-2">
      <UButton color="neutral" variant="outline" icon="i-lucide-refresh-cw" label="Registrar otro estado de cuenta" @click="emit('reset')" />
      <UButton color="primary" variant="solid" icon="i-lucide-arrow-left-right" label="Ver transacciones" to="/transacciones" />
    </div>
  </UCard>
</template>
