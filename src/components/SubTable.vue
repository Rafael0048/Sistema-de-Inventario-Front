<script setup>
  import { onMounted, ref } from 'vue'
  import { formatMoney } from '@/utiliy/format'
  import DeleteModal from './DeleteModal.vue'
  import EditModal from './EditModal.vue'
  const data = ref({})
  const openModal = ref(false)
  const openDeleteModal = ref(false)

  const props = defineProps({

    headers: {
      type: Array,
      required: true,
    },
    fields: {
      type: Array,
      required: false,
    },
    store: {
      type: Object,
      required: true,
    },
    subTableHeaders: {
      type: Array,
    },
    father: {
      type: Object,
      required: true,
    },
    nameSpace: {
      type: String,
      required: true,
    },

  })

  function editItemModal (item) {
    // Copia con la cantidad actual como valor editable (no se modifica la fila)
    data.value = { ...item, quantity: item.actualQuantity }
    openModal.value = true
  }
  function deleteItemModal (item) {
    data.value = item
    openDeleteModal.value = true
  }

  onMounted(async () => {
    await props.store.getItem(props.father)
  })
</script>
<template>
  <v-card color="background">

    <v-data-table
      class="custom-table"
      :headers="props.headers"
      :items="props.store.items"
      :items-per-page-text="`${props.nameSpace} por página `"
      :no-data-text="`No se han encontrado ${props.nameSpace} `"
    >
      <template #item.basePrice="{ item }">
        {{ formatMoney(item.basePrice ?? item.price) }}
      </template>

      <template #item.expensePerUnit="{ item }">
        <span :class="Number(item.expensePerUnit) > 0 ? 'text-primary font-weight-medium' : 'text-medium-emphasis'">
          {{ Number(item.expensePerUnit) > 0 ? `+${formatMoney(item.expensePerUnit)}` : formatMoney(0) }}
        </span>
      </template>

      <template #item.price="{ item }">
        <span class="font-weight-bold">{{ formatMoney(item.price) }}</span>
      </template>

      <template #item.actions="{ item }">
        <template v-if="props.nameSpace!='Compras'">
          <v-hover v-slot="{ isHovering, props: hoverProps }">
            <v-btn :color="isHovering ? 'primary' : undefined" icon v-bind="hoverProps" @click="editItemModal(item)">
              <v-icon>mdi-pencil</v-icon>
            </v-btn>
          </v-hover>

        </template>

        <v-hover v-slot="{ isHovering, props: hoverProps }">
          <v-btn :color="isHovering ? 'error' : undefined" icon v-bind="hoverProps" @click="deleteItemModal(item)">
            <v-icon>mdi-delete</v-icon>
          </v-btn>
        </v-hover>

      </template>

    </v-data-table>
  </v-card>

  <EditModal v-model="openModal" :data="data" :fields="props.fields" :store="props.store" />
  <DeleteModal v-model="openDeleteModal" :data="data" :store="props.store" />

</template>
