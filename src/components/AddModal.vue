<script setup>
  import { ref } from 'vue'
  import { useDisplay } from 'vuetify'

  const { xs } = useDisplay()
  const openModal = ref(false)
  const loading = ref(false)
  const data = ref({})
  const props = defineProps({
    fields: {
      type: Array,
      required: true,
    },
    store: {
      type: Object,
      required: true,
    },
    nameSpace: {
      type: String,
      required: true,
    },
    fatherId: {
      type: Object,
    },
    buttonLabel: {
      type: String,
      default: 'Agregar',
    },
  })

  async function saveData () {
    loading.value = true
    try {
      // Se envía una copia: algunos stores modifican el objeto recibido
      await (props.fatherId ? props.store.addItem({ ...data.value }, props.fatherId) : props.store.addItem({ ...data.value }))
      data.value = {}
      openModal.value = false
    } catch {
      // El store ya mostró el motivo; el modal queda abierto con los datos para corregir
    } finally {
      loading.value = false
    }
  }
</script>

<template>
  <v-btn
    class="mb-2 mt-2"
    color="primary"
    prepend-icon="mdi-plus"
    variant="outlined"
    @click="openModal = true"
  >
    {{ props.buttonLabel }}
  </v-btn>

  <v-dialog v-model="openModal" :fullscreen="xs" max-width="560" scrollable>
    <v-card>
      <v-card-title class="d-flex align-center justify-space-between">
        <span>Agregar {{ props.nameSpace }}</span>

        <v-btn
          aria-label="Cerrar"
          icon="mdi-close"
          size="small"
          variant="text"
          @click="openModal = false"
        />
      </v-card-title>

      <v-divider />

      <v-card-text>
        <v-form id="add-modal-form" @submit.prevent="saveData">
          <v-row dense>
            <v-col
              v-for="field in props.fields"
              :key="field.value"
              :cols="field.cols || 12"
              :sm="field.half ? 6 : 12"
            >
              <v-select
                v-if="field.type === 'select'"
                v-model="data[field.value]"
                density="comfortable"
                :hint="typeof field.hint === 'function' ? field.hint(data) : field.hint"
                item-title="title"
                item-value="value"
                :items="field.options"
                :label="field.title"
                :persistent-hint="!!field.hint"
                variant="solo-filled"
              />

              <v-text-field
                v-else
                v-model="data[field.value]"
                autocomplete="off"
                density="comfortable"
                :hint="typeof field.hint === 'function' ? field.hint(data) : field.hint"
                :label="field.title"
                :persistent-hint="!!field.hint"
                :type="field.type"
                variant="solo-filled"
              />
            </v-col>
          </v-row>
        </v-form>
      </v-card-text>

      <v-divider />

      <v-card-actions class="pa-3">
        <v-spacer />
        <v-btn color="error" variant="text" @click="openModal = false">Cancelar</v-btn>
        <v-btn
          color="success"
          form="add-modal-form"
          :loading="loading"
          type="submit"
          variant="flat"
        >
          Guardar
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
