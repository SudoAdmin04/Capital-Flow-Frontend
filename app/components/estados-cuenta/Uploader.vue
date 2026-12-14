<script setup lang="ts">
import { MAX_STATEMENT_BYTES } from '~/services/statement-import.service'

interface CuentaOpcion {
  value: string
  label: string
  institution?: string
}

const props = defineProps<{
  file: File | null
  cuentas: CuentaOpcion[]
  loading?: boolean
  error?: string | null
  loadingCatalogos?: boolean
}>()

const emit = defineEmits<{
  'change-file': [file: File | null]
  submit: []
}>()

const cuenta = defineModel<string>('accountId', { default: '' })
const titular = defineModel<string>('holderName', { default: '' })
const subcuentas = defineModel<boolean>('includeSubAccounts', { default: true })

const inputRef = ref<HTMLInputElement | null>(null)
const arrastrando = ref(false)

const tamanoLegible = computed(() => {
  if (!props.file) return ''
  const kb = props.file.size / 1024
  return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.round(kb)} KB`
})

const limiteMb = Math.round(MAX_STATEMENT_BYTES / (1024 * 1024))

function abrirSelector() {
  if (props.loading) return
  inputRef.value?.click()
}

function onInput(event: Event) {
  const target = event.target as HTMLInputElement
  emit('change-file', target.files?.[0] ?? null)
  // Permite volver a elegir el mismo archivo después de quitarlo.
  target.value = ''
}

function onDrop(event: DragEvent) {
  arrastrando.value = false
  if (props.loading) return
  const file = event.dataTransfer?.files?.[0] ?? null
  if (file) emit('change-file', file)
}
</script>

<template>
  <UCard
    class="border border-white/10"
    :ui="{
      header: 'py-3.5 px-5 border-b border-white/10 bg-white/[0.02]',
      body: 'p-4 sm:p-5 flex flex-col gap-5',
    }"
  >
    <template #header>
      <div class="flex items-center gap-3">
        <span class="flex items-center justify-center p-2 rounded-lg bg-primary-50 dark:bg-primary-950/50 text-primary-500 shrink-0">
          <UIcon name="i-lucide-file-up" class="size-5" />
        </span>
        <div class="min-w-0">
          <h2 class="text-sm font-bold text-white tracking-wide">Subir estado de cuenta</h2>
          <p class="text-xs text-white/45">PDF · máximo {{ limiteMb }} MB · imágenes aún no soportadas</p>
        </div>
      </div>
    </template>

    <input
      ref="inputRef"
      type="file"
      accept="application/pdf,.pdf"
      class="hidden"
      :disabled="loading"
      @change="onInput"
    >

    <div
      role="button"
      tabindex="0"
      class="group flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors"
      :class="[
        arrastrando ? 'border-primary-400 bg-primary-500/10' : 'border-white/15 bg-white/[0.02] hover:border-white/30',
        loading ? 'pointer-events-none opacity-60' : 'cursor-pointer',
      ]"
      @click="abrirSelector"
      @keydown.enter.prevent="abrirSelector"
      @keydown.space.prevent="abrirSelector"
      @dragover.prevent="arrastrando = true"
      @dragleave.prevent="arrastrando = false"
      @drop.prevent="onDrop"
    >
      <UIcon
        :name="file ? 'i-lucide-file-check-2' : 'i-lucide-file-text'"
        class="size-9"
        :class="file ? 'text-emerald-400' : 'text-white/30 group-hover:text-white/50'"
      />
      <div class="flex flex-col gap-1">
        <p class="text-sm font-semibold text-white">
          {{ file ? file.name : 'Arrastra tu PDF aquí o haz clic para seleccionarlo' }}
        </p>
        <p class="text-xs text-white/45">
          {{ file ? `${tamanoLegible} · listo para analizar` : 'Detectamos banco, periodo, saldos y movimientos automáticamente' }}
        </p>
      </div>

      <div v-if="file" class="flex items-center gap-2">
        <UButton
          color="neutral"
          variant="soft"
          size="xs"
          icon="i-lucide-repeat"
          label="Cambiar archivo"
          @click.stop="abrirSelector"
        />
        <UButton
          color="error"
          variant="ghost"
          size="xs"
          icon="i-lucide-trash-2"
          label="Quitar"
          @click.stop="emit('change-file', null)"
        />
      </div>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <UFormField label="Cuenta destino" size="sm" hint="Opcional: se detecta del encabezado">
        <USelectMenu
          v-model="cuenta"
          :items="props.cuentas"
          value-key="value"
          label-key="label"
          :loading="props.loadingCatalogos"
          placeholder="Detectar desde el documento"
          icon="i-lucide-landmark"
          class="w-full"
          clear
        />
      </UFormField>
      <UFormField label="Titular" size="sm" hint="Ayuda a detectar traspasos internos">
        <UInput v-model="titular" placeholder="Ej. Alan Sánchez" maxlength="160" class="w-full" />
      </UFormField>
    </div>

    <div class="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2">
      <USwitch v-model="subcuentas" size="sm" />
      <div class="min-w-0">
        <p class="text-xs font-semibold text-white">Incluir subcuentas y cajitas</p>
        <p class="text-[11px] text-white/40">Se incluyen marcados para revisión; desactívalo si el banco duplica esos movimientos.</p>
      </div>
    </div>

    <UAlert
      v-if="error"
      color="error"
      variant="soft"
      icon="i-lucide-triangle-alert"
      title="No se pudo analizar"
      :description="error"
    />

    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <p class="text-xs text-white/40">
        El análisis usa IA y puede requerir revisión manual de algunos movimientos.
      </p>
      <UButton
        color="primary"
        size="md"
        icon="i-lucide-sparkles"
        :loading="loading"
        :disabled="!file || loading"
        label="Analizar estado de cuenta"
        @click="emit('submit')"
      />
    </div>
  </UCard>
</template>
