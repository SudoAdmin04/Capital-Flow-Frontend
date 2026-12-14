<script setup lang="ts">
import type { ImportFilters } from '~/composables/useEstadosCuenta'

const props = defineProps<{
  filtros: ImportFilters
  total: number
  visibles: number
  revision: number
  duplicados: number
  internos: number
  activos: number
}>()

const emit = defineEmits<{ clear: [] }>()

const chips = computed(() => [
  {
    key: 'needsReview' as const,
    label: 'Requieren revisión',
    icon: 'i-lucide-flag',
    count: props.revision,
  },
  {
    key: 'duplicates' as const,
    label: 'Posibles duplicados',
    icon: 'i-lucide-copy',
    count: props.duplicados,
  },
  {
    key: 'internal' as const,
    label: 'Traspasos y pagos de tarjeta',
    icon: 'i-lucide-arrow-left-right',
    count: props.internos,
  },
])
</script>

<template>
  <UCard
    class="border border-white/10"
    :ui="{
      header: 'py-3 px-4 sm:px-5 border-b border-white/10 bg-white/[0.02]',
      body: 'p-4 sm:p-5 flex flex-col gap-4',
    }"
  >
    <template #header>
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-2 min-w-0">
          <UIcon name="i-lucide-list-filter" class="size-4 text-white/50 shrink-0" />
          <span class="text-sm font-bold text-white tracking-wide truncate">Filtros</span>
          <UBadge v-if="activos > 0" color="primary" variant="subtle" size="sm" class="font-semibold shrink-0">
            {{ activos }} activo{{ activos === 1 ? '' : 's' }}
          </UBadge>
        </div>
        <div class="flex items-center gap-3 shrink-0">
          <span class="text-xs text-white/40">{{ visibles }} de {{ total }}</span>
          <UButton
            v-if="activos > 0"
            color="neutral"
            variant="soft"
            size="xs"
            label="Limpiar"
            class="text-white/60 hover:text-white"
            @click="emit('clear')"
          />
        </div>
      </div>
    </template>

    <div class="flex flex-col lg:flex-row lg:items-center gap-3">
      <UInput
        v-model="filtros.search"
        leading-icon="i-lucide-search"
        placeholder="Buscar por concepto, referencia o detalle..."
        size="md"
        class="w-full lg:max-w-sm"
      >
        <template v-if="filtros.search" #trailing>
          <UButton color="neutral" variant="link" size="xs" icon="i-lucide-x" :padded="false" aria-label="Limpiar búsqueda" @click="filtros.search = ''" />
        </template>
      </UInput>

      <div class="flex flex-wrap items-center gap-1.5 rounded-xl bg-white/[0.03] border border-white/5 p-1.5 w-fit max-w-full">
        <UButton
          v-for="chip in chips"
          :key="chip.key"
          size="sm"
          :color="filtros[chip.key] ? 'primary' : 'neutral'"
          :variant="filtros[chip.key] ? 'solid' : 'ghost'"
          class="rounded-lg font-semibold"
          :disabled="chip.count === 0 && !filtros[chip.key]"
          @click="filtros[chip.key] = !filtros[chip.key]"
        >
          <span class="flex items-center gap-1.5">
            <UIcon :name="chip.icon" class="size-3.5" />
            {{ chip.label }}
            <span class="text-[11px] opacity-70">{{ chip.count }}</span>
          </span>
        </UButton>
      </div>
    </div>
  </UCard>
</template>
