<script setup lang="ts">
useHead({ title: 'Historial de estados de cuenta' })
</script>

<template>
  <div class="space-y-6">
    <AppToolbar
      title="Historial de estados de cuenta"
      description="Bóveda de archivos subidos, metadatos y estado de importación"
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

    <UCard
      class="border border-white/10"
      :ui="{ body: 'p-8 sm:p-12 flex flex-col items-center text-center gap-4' }"
    >
      <span class="flex items-center justify-center size-14 rounded-2xl bg-white/5 text-white/40">
        <UIcon name="i-lucide-archive" class="size-8" />
      </span>

      <div class="flex flex-col gap-1 max-w-lg">
        <h2 class="text-lg font-semibold text-white">Historial no disponible todavía</h2>
        <p class="text-sm text-white/50">
          El módulo <code class="text-white/70">statement-import</code> del backend hoy solo publica
          <code class="text-white/70">POST /statement-imports/parse</code> y
          <code class="text-white/70">POST /statement-imports/:id/commit</code>.
          No existe un listado de importaciones ni un endpoint para recuperar el archivo guardado,
          así que esta vista quedará vacía hasta que el backend lo exponga.
        </p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-2xl pt-2">
        <div
          v-for="faltante in [
            { icon: 'i-lucide-list', titulo: 'Listado', detalle: 'GET /statement-imports con filtros y paginación' },
            { icon: 'i-lucide-file-search', titulo: 'Archivo', detalle: 'GET /statement-imports/:id/file (stream o URL firmada)' },
            { icon: 'i-lucide-rotate-ccw', titulo: 'Reintento', detalle: 'Reabrir un borrador o reintentar un commit fallido' },
          ]"
          :key="faltante.titulo"
          class="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-left"
        >
          <UIcon :name="faltante.icon" class="size-4 text-white/35 mb-2" />
          <p class="text-sm font-semibold text-white/80">{{ faltante.titulo }}</p>
          <p class="text-xs text-white/45">{{ faltante.detalle }}</p>
        </div>
      </div>

      <p class="text-xs text-white/35 max-w-lg">
        Los metadatos sí quedan guardados en la base de datos
        (<code class="text-white/50">statement_imports</code>), pero el frontend no puede consultarlos sin endpoint.
      </p>

      <UButton color="primary" variant="solid" icon="i-lucide-file-up" label="Ir al analizador" to="/estados-cuenta" />
    </UCard>
  </div>
</template>
