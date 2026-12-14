<script setup lang="ts">
import type { DraftRow, DraftType } from '~/composables/useEstadosCuenta'
import { formatDate, formatMoney } from '~/utils/format'
import { isInternalMovement, statementIssueLabel, statementKindLabel } from '~/utils/statement-import'

type Opcion = { value: string, label: string }

const props = defineProps<{
  rows: DraftRow[]
  errores: Map<number, Record<string, string>>
  cuentas: Opcion[]
  deudas: Opcion[]
  todasCategorias: Opcion[]
  categoriasPara: (tipo: DraftType) => Opcion[]
  moneda: string
  todosSeleccionados: boolean
  seleccionados: number
  total: number
}>()

const emit = defineEmits<{
  'toggle-all': [value: boolean]
  'toggle': [row: DraftRow, value: boolean]
  'expand': [row: DraftRow]
  'change-type': [row: DraftRow, tipo: DraftType]
  'bulk-category': [categoryId: string]
}>()

const tipoItems = [
  { value: 'income', label: 'Ingreso' },
  { value: 'expense', label: 'Egreso' },
  { value: 'transfer', label: 'Traspaso' },
]

const categoriaMasiva = ref<string>('')

function cambiarTipo(row: DraftRow, value: unknown) {
  emit('change-type', row, value as DraftType)
}

function erroresDe(row: DraftRow): Record<string, string> {
  return props.errores.get(row.index) ?? {}
}

function errorDe(row: DraftRow, campo: string): string | undefined {
  return erroresDe(row)[campo]
}

function opcionesMovimiento(row: DraftRow): Opcion[] {
  return row.type === 'transfer' ? props.cuentas : props.categoriasPara(row.type)
}

function acento(row: DraftRow): string {
  if (Object.keys(erroresDe(row)).length) return 'border-l-red-500/70'
  if (row.possibleDuplicate) return 'border-l-amber-400/70'
  if (row.needsReview) return 'border-l-amber-400/40'
  if (isInternalMovement(row.source.kind)) return 'border-l-sky-400/50'
  return 'border-l-transparent'
}

function aplicarMasiva() {
  if (!categoriaMasiva.value) return
  emit('bulk-category', categoriaMasiva.value)
  categoriaMasiva.value = ''
}

const confianza = (row: DraftRow) => Math.round((row.source.confidence ?? 0) * 100)
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div class="flex items-center gap-2 text-xs text-white/50">
        <span class="font-semibold text-white/70">{{ seleccionados }}</span> de {{ total }} seleccionados
        <span class="text-white/25">·</span>
        <span>Edita fecha, concepto, tipo, categoría y monto antes de confirmar</span>
      </div>
      <div class="flex items-center gap-2">
        <USelectMenu
          v-model="categoriaMasiva"
          :items="todasCategorias"
          value-key="value"
          label-key="label"
          placeholder="Asignar categoría…"
          icon="i-lucide-tags"
          size="sm"
          class="w-52"
          :disabled="seleccionados === 0"
          @update:model-value="aplicarMasiva"
        />
        <UButton
          color="neutral"
          variant="soft"
          size="sm"
          :label="todosSeleccionados ? 'Quitar selección' : 'Seleccionar todos'"
          :icon="todosSeleccionados ? 'i-lucide-square' : 'i-lucide-check-square'"
          @click="emit('toggle-all', !todosSeleccionados)"
        />
      </div>
    </div>

    <div class="rounded-xl border border-white/10 overflow-hidden bg-white/[0.01]">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[960px] text-sm">
          <thead class="bg-white/[0.03] text-[11px] uppercase tracking-widest text-white/45">
            <tr>
              <th class="w-10 px-3 py-2.5">
                <UICheckbox
                  :model-value="todosSeleccionados"
                  :disabled="rows.length === 0"
                  aria-label="Seleccionar todos los movimientos"
                  @update:model-value="emit('toggle-all', $event === true)"
                />
              </th>
              <th class="w-36 text-left px-2 py-2.5 font-semibold">Fecha</th>
              <th class="text-left px-2 py-2.5 font-semibold">Concepto</th>
              <th class="w-32 text-left px-2 py-2.5 font-semibold">Tipo</th>
              <th class="w-56 text-left px-2 py-2.5 font-semibold">Categoría / destino</th>
              <th class="w-32 text-right px-2 py-2.5 font-semibold">Monto</th>
              <th class="w-10 px-2 py-2.5" />
            </tr>
          </thead>

          <tbody class="divide-y divide-white/5">
            <template v-for="row in rows" :key="row.index">
              <tr class="align-top transition-opacity" :class="row.selected ? '' : 'opacity-55'">
                <td class="px-3 py-3 border-l-2" :class="acento(row)">
                  <UICheckbox
                    :model-value="row.selected"
                    :aria-label="`Incluir ${row.concept}`"
                    @update:model-value="emit('toggle', row, $event === true)"
                  />
                </td>

                <td class="px-2 py-2.5">
                  <UInput v-model="row.date" type="date" size="sm" class="w-full" />
                  <p v-if="errorDe(row, 'date')" class="mt-1 text-[11px] text-red-400">{{ errorDe(row, 'date') }}</p>
                </td>

                <td class="px-2 py-2.5 min-w-0">
                  <UInput v-model="row.concept" size="sm" class="w-full" maxlength="160" placeholder="Concepto" />
                  <p v-if="errorDe(row, 'concept')" class="mt-1 text-[11px] text-red-400">{{ errorDe(row, 'concept') }}</p>

                  <div class="mt-1.5 flex flex-wrap items-center gap-1">
                    <UBadge
                      v-if="row.possibleDuplicate"
                      color="warning"
                      variant="subtle"
                      size="sm"
                      class="font-semibold"
                    >
                      <UIcon name="i-lucide-copy" class="size-3 mr-1" />
                      Posible duplicado
                    </UBadge>
                    <UBadge
                      v-else-if="row.needsReview"
                      color="warning"
                      variant="subtle"
                      size="sm"
                      class="font-semibold"
                    >
                      Revisar
                    </UBadge>
                    <UBadge color="neutral" variant="subtle" size="sm">
                      {{ statementKindLabel(row.source.kind) }}
                    </UBadge>
                    <UBadge v-if="row.source.isSubAccount" color="info" variant="subtle" size="sm">
                      {{ row.source.subAccountName || 'Subcuenta' }}
                    </UBadge>
                    <UBadge v-if="confianza(row) < 50" color="error" variant="subtle" size="sm">
                      Confianza {{ confianza(row) }}%
                    </UBadge>
                    <span v-if="row.source.reference" class="text-[11px] text-white/35">
                      Ref. {{ row.source.reference }}
                    </span>
                  </div>
                </td>

                <td class="px-2 py-2.5">
                  <USelect
                    :model-value="row.type"
                    :items="tipoItems"
                    size="sm"
                    class="w-full"
                    @update:model-value="cambiarTipo(row, $event)"
                  />
                </td>

                <td class="px-2 py-2.5">
                  <USelectMenu
                    v-if="row.type === 'transfer'"
                    v-model="row.destinationAccountId"
                    :items="opcionesMovimiento(row)"
                    value-key="value"
                    label-key="label"
                    size="sm"
                    placeholder="Cuenta destino"
                    icon="i-lucide-arrow-right-left"
                    class="w-full"
                  />
                  <USelectMenu
                    v-else
                    v-model="row.categoryId"
                    :items="opcionesMovimiento(row)"
                    value-key="value"
                    label-key="label"
                    size="sm"
                    placeholder="Categoría"
                    icon="i-lucide-tag"
                    class="w-full"
                  />
                  <p v-if="errorDe(row, 'categoryId')" class="mt-1 text-[11px] text-red-400">{{ errorDe(row, 'categoryId') }}</p>
                  <p v-if="errorDe(row, 'destinationAccountId')" class="mt-1 text-[11px] text-red-400">
                    {{ errorDe(row, 'destinationAccountId') }}
                  </p>
                </td>

                <td class="px-2 py-2.5">
                  <UInput
                    v-model="row.amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    size="sm"
                    class="w-full"
                    :ui="{ base: 'text-right' }"
                    placeholder="0.00"
                  />
                  <p v-if="errorDe(row, 'amount')" class="mt-1 text-[11px] text-red-400 text-right">{{ errorDe(row, 'amount') }}</p>
                </td>

                <td class="px-2 py-2.5">
                  <UButton
                    color="neutral"
                    variant="ghost"
                    size="xs"
                    :icon="row.expanded ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
                    :aria-label="row.expanded ? 'Ocultar detalle' : 'Ver detalle'"
                    @click="emit('expand', row)"
                  />
                </td>
              </tr>

              <tr v-if="row.expanded" class="bg-white/[0.02]">
                <td />
                <td colspan="6" class="px-2 py-4">
                  <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <UFormField label="Descripción" size="sm" :hint="`${row.description.length}/2000`">
                      <UTextarea v-model="row.description" :rows="3" maxlength="2000" class="w-full" placeholder="Detalle largo del movimiento" />
                      <p v-if="errorDe(row, 'description')" class="mt-1 text-[11px] text-red-400">{{ errorDe(row, 'description') }}</p>
                    </UFormField>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <UFormField label="Referencia" size="sm" :hint="`${row.reference.length}/60`">
                        <UInput v-model="row.reference" size="sm" maxlength="60" class="w-full" placeholder="Folio o autorización" />
                        <p v-if="errorDe(row, 'reference')" class="mt-1 text-[11px] text-red-400">{{ errorDe(row, 'reference') }}</p>
                      </UFormField>
                      <UFormField label="Deuda vinculada" size="sm" hint="Opcional">
                        <USelectMenu
                          :model-value="row.debtId"
                          :items="deudas"
                          value-key="value"
                          label-key="label"
                          size="sm"
                          placeholder="Sin deuda"
                          class="w-full"
                          clear
                          @update:model-value="row.debtId = $event ?? ''"
                        />
                      </UFormField>
                    </div>

                    <div class="lg:col-span-2 flex flex-col gap-2 rounded-lg border border-white/10 bg-black/20 px-3 py-2.5">
                      <p class="text-[11px] uppercase tracking-widest text-white/35 font-semibold">Texto original del documento</p>
                      <p class="text-xs text-white/60 break-words">{{ row.source.rawConcept }}</p>
                      <p v-if="row.source.richDetails" class="text-xs text-white/45 break-words">{{ row.source.richDetails }}</p>

                      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-white/40">
                        <span>Confianza {{ confianza(row) }}%</span>
                        <span v-if="row.source.suggestedCategoryName">Sugerencia: {{ row.source.suggestedCategoryName }}</span>
                        <span v-if="row.appliedRule">Regla aplicada: «{{ row.appliedRule.pattern }}»</span>
                        <span v-if="row.duplicateOf">
                          Coincide con {{ formatDate(row.duplicateOf.date) }} · {{ formatMoney(row.duplicateOf.amount, moneda) }} · {{ row.duplicateOf.concept }}
                        </span>
                      </div>

                      <ul v-if="row.warnings.length" class="list-disc pl-4 space-y-0.5 text-[11px] text-amber-300/80">
                        <li v-for="w in row.warnings" :key="w">{{ statementIssueLabel(w) }}</li>
                      </ul>
                    </div>
                  </div>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>

      <div v-if="!rows.length" class="flex flex-col items-center justify-center py-12 gap-3">
        <UIcon name="i-lucide-search-x" class="size-8 text-white/30" />
        <p class="text-sm text-white/50 font-medium">No hay movimientos que coincidan con los filtros.</p>
        <p class="text-xs text-white/35">Prueba limpiando la búsqueda o los filtros activos.</p>
      </div>
    </div>
  </div>
</template>
