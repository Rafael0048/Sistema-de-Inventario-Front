<script setup>
  import { ref } from 'vue'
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
  >Agregar</v-btn>

  <v-dialog v-model="openModal" max-width="500">
    <v-card>
      <v-card-title>Agregar {{ props.nameSpace }}</v-card-title>

      <v-card-text>
        <v-form>
          <template v-for="field in props.fields" :key="field.value">
            <v-label>{{ field.title }}</v-label>

            <template v-if="field.type === 'select'">
              <v-select
                v-model="data[field.value]"
                item-title="title"
                item-value="value"
                :items="field.options"
                variant="solo-filled"
              />
            </template>

            <template v-else>
              <v-text-field
                v-model="data[field.value]"
                autocomplete="off"
                class="mb-2"
                :hint="typeof field.hint === 'function' ? field.hint(data) : field.hint"
                :persistent-hint="!!field.hint"
                :type="field.type"
                variant="solo-filled"
              />
            </template>

          </template>
        </v-form>
      </v-card-text>

      <v-card-actions>
        <v-spacer />
        <v-btn color="error" @click="openModal = false">Cancelar</v-btn>
        <v-btn color="success" :loading="loading" variant="outlined" @click="saveData()">Guardar</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
<style scoped>

</style>
