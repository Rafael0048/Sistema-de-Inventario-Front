<script setup>
  import { ref, toRaw, watch } from 'vue'
  const modelValue = defineModel({ type: Boolean, default: false })
  const loading = ref(false)
  const props = defineProps({
    data: {
      type: Object,
      required: true,
    },
    fields: {
      type: Array,
      required: true,
    },
    store: {
      type: Object,
      required: true,
    },

  })
  // Copia local: los cambios no tocan la fila de la tabla hasta que se guardan
  const form = ref({})
  watch(modelValue, open => {
    if (open) form.value = { ...toRaw(props.data) }
  }, { immediate: true })

  async function editItem () {
    loading.value = true
    try {
      await props.store.editItem(form.value)
      modelValue.value = false
    } catch {
      // El store ya mostró el motivo; el modal queda abierto para corregir
    } finally {
      loading.value = false
    }
  }
</script>
<template>
  <v-dialog v-model="modelValue" max-width="500">
    <v-card>
      <v-card-title>Editar {{ props.data?.name || (props.data?.lotId ? `Lote #${props.data.lotId}` : 'elemento') }}</v-card-title>

      <v-card-text>
        <v-form>
          <template v-for="field in props.fields" :key="field.value">
            <v-label>
              {{ field.title }}
            </v-label>

            <v-select
              v-if="field.type === 'select'"
              v-model="form[field.value]"
              item-title="title"
              item-value="value"
              :items="field.options"
              variant="solo-filled"
            />

            <v-text-field
              v-else
              v-model="form[field.value]"
              class="mb-2"
              :hint="typeof field.hint === 'function' ? field.hint(form) : field.hint"
              :persistent-hint="!!field.hint"
              :placeholder="field.title"
              :type="field.type"
              variant="solo-filled"
            />
          </template>
        </v-form>
      </v-card-text>

      <v-card-actions>
        <v-spacer />
        <v-btn color="error" @click="modelValue = false">Cancelar</v-btn>
        <v-btn color="success" :loading="loading" variant="outlined" @click="editItem()">Guardar</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
