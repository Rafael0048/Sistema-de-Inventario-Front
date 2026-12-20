<script setup>
  import { onMounted, ref } from 'vue'
  import AddModal from '@/components/AddModal.vue'
  import SubTable from '@/components/SubTable.vue'
  import router from '@/router'
  import { useProductStore } from '@/stores/productStore.js'
  import { formatMoney } from '@/utiliy/format'
  import { useAuthStore } from '../stores/authStore'
  import DeleteModal from './DeleteModal.vue'
  import EditModal from './EditModal.vue'
  const authStore = useAuthStore()
  const openModal = ref(false)
  const openDeleteModal = ref(false)
  const data = ref({})
  const loading = ref(false)
  const subTableData = ref([])
  const openSubTableModal = ref(false)
  const search = ref('')
  const itemsPerPage = ref(10)
  const subTableFather = ref({})
  const props = defineProps({
    items: {
      type: Array,
      required: true,
    },
    headers: {
      type: Array,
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
    subTableHeaders: {
      type: Array,
    },
    nameSpace: {
      type: String,
      required: true,
    },
    subNameSpace: {
      type: String,
    },
    subFields: {
      type: Array,
    },
    subStore: {
      type: Object,
    },
    canAdd: {
      type: Boolean,
      default: true,
    },
  })

  function editItemModal (item) {
    data.value = item
    openModal.value = true
  }
  function deleteItemModal (item) {
    data.value = item
    openDeleteModal.value = true
  }

  async function editItem (item) {
    loading.value = true
    try {
      await props.store.editItem(item)
      openModal.value = false
    } catch (error) {
      console.error('Error editando un item:', error)
    } finally {
      loading.value = false
    }
  }
  async function deleteItem (item) {
    loading.value = true
    try {
      await props.store.deleteItem(item)
      openDeleteModal.value = false
    } catch (error) {
      console.error('Error eliminando un item:', error)
    } finally {
      loading.value = false
    }
  }
  function viewSubTable (item) {
    subTableData.value = item
    openSubTableModal.value = true
  }

  let timeoutId = null

  async function loadItems ({ page, itemsPerPage, sortBy, search }) {
    loading.value = true
    clearTimeout(timeoutId)

    timeoutId = setTimeout(async () => {
      try {
        await props.store.getItem(page, itemsPerPage, search, sortBy)
      } catch (error) {
        console.error('Error cargando datos:', error)
      } finally {
        loading.value = false
      }
    }, 400)
  }
  async function viewMovements (item) {
    router.push({
      path: '/movimientos',
      query: { product: item.name },
    })
  }
  async function viewAllPurchases (fatherName) {
    let query = {}
    query = props.nameSpace === 'Proveedores' ? { provider: fatherName } : { product: fatherName }
    router.push({
      path: '/compras',
      query: query,
    })
  }

</script>

<template>
  <div>
    <v-card class="pa-2 h-100 d-flex flex-column" color="background">
      <v-card-title class="text-center text-uppercase">
        {{ props.nameSpace }}
      </v-card-title>

      <div class="pa-4 d-flex align-center justify-space-between">
        <AddModal
          v-if="props.canAdd"
          :fields="props.fields"
          :name-space="props.nameSpace"
          :store="props.store"
        />

        <v-text-field
          v-model="search"
          append-inner-icon="mdi-magnify"
          autocomplete="off"
          density="compact"
          hide-details
          label="Buscar"
          max-width="350px"
          variant="solo-filled"
        />
      </div>

      <v-data-table-server
        class="custom-table flex-grow-1 d-flex flex-column"
        density="comfortable"
        :headers="props.headers"
        :items="props.items"
        :items-length="props.store.itemCount"
        :items-per-page-text="`${props.nameSpace} por página `"
        :loading="loading"
        :no-data-text="`No se han encontrado ${props.nameSpace} `"
        :search="search"
        @update:options="loadItems"
      >
        <template #item.quantity="{ item }">
          <!-- Rojo si está en o por debajo del stock mínimo del producto -->
          <span
            :class="item.lowStock ? 'text-error font-weight-bold' : 'text-success font-weight-bold'"
            :title="item.minStock !== undefined ? `Stock mínimo: ${item.minStock}` : undefined"
          >
            {{ item.quantity }}
          </span>
        </template>

        <template #item.cost="{ item }">{{ formatMoney(item.cost) }}</template>
        <template #item.recommendedPrice="{ item }">{{ formatMoney(item.recommendedPrice) }}</template>
        <template #item.marginPercent="{ item }">{{ item.marginPercent !== undefined ? `${Number(item.marginPercent)}%` : '—' }}</template>

        <template #item.price="{ item }">
          <div class="d-flex align-center ga-2">
            <span :class="item.belowCost ? 'text-error font-weight-bold' : 'font-weight-bold'">{{ formatMoney(item.price) }}</span>

            <v-chip
              v-if="item.priceSource"
              class="font-weight-medium"
              :color="item.priceSource === 'manual' ? 'info' : 'success'"
              size="small"
              variant="tonal"
            >
              {{ item.priceSource === 'manual' ? 'Manual' : 'Recomendado' }}
            </v-chip>

            <v-icon v-if="item.belowCost" color="error" size="small" title="El precio de venta no cubre el costo">mdi-alert</v-icon>
          </div>
        </template>

        <template #item.actions="{ item }">
          <v-hover v-if="props.store.editItem" v-slot="{ isHovering, props: hoverProps }">
            <v-btn
              :color="isHovering ? 'primary' : undefined"
              icon
              variant="plain"
              v-bind="hoverProps"
              @click="editItemModal(item)"
            >
              <v-icon>mdi-pencil</v-icon>
            </v-btn>
          </v-hover>

          <v-hover
            v-if="authStore.hasRole('Administrador')"
            v-slot="{ isHovering, props: hoverProps }"
          >
            <v-btn
              :color="isHovering ? 'error' : undefined"
              icon
              variant="plain"
              v-bind="hoverProps"
              @click="deleteItemModal(item)"
            >
              <v-icon>mdi-delete</v-icon>
            </v-btn>
          </v-hover>

          <template v-if="props.nameSpace === 'Productos'">
            <v-hover v-slot="{ isHovering, props: hoverProps }">
              <v-btn
                :color="isHovering ? 'primary' : undefined"
                icon
                v-bind="hoverProps"
                variant="plain"
                @click="viewMovements(item)"
              >
                <v-icon>mdi-eye</v-icon>
              </v-btn>
            </v-hover>
          </template>
        </template>

        <template #item.lot="{ item }">
          <v-btn
            variant="tonal"
            @click="
              () => {
                viewSubTable(item.lot);
                subTableFather = item;
              }
            "
          >Ver lotes</v-btn>
        </template>

        <template #item.purchases="{ item }">
          <v-btn
            variant="tonal"
            @click="
              () => {
                viewSubTable(item.purchases);
                subTableFather = item;
              }
            "
          >Ver compras</v-btn>
        </template>

        <template #item.debt="{ item }">
          <v-chip
            v-if="item.debt"
            class="font-weight-medium"
            color="error"
            size="small"
            variant="tonal"
          >
            Pendiente
          </v-chip>

          <v-chip
            v-else
            class="font-weight-medium"
            color="success"
            size="small"
            variant="tonal"
          >
            Al día
          </v-chip>
        </template>
      </v-data-table-server>
    </v-card>

    <!-- Modales -->
    <EditModal
      v-model="openModal"
      :data="data"
      :fields="props.fields"
      :store="props.store"
    />

    <DeleteModal v-model="openDeleteModal" :data="data" :store="props.store" />

    <v-dialog v-model="openSubTableModal" max-width="1200">
      <v-card color="background">
        <v-row>
          <v-col class="d-flex align-center pt-5">
            <v-card-title>{{ props.subNameSpace }} de
              {{ subTableFather.name }}</v-card-title>

            <v-hover v-slot="{ isHovering, props: hoverProps }">
              <v-btn
                :color="isHovering ? 'primary' : undefined"
                icon
                v-bind="hoverProps"
                @click="viewAllPurchases(subTableFather.name)"
              >
                <v-icon>mdi-eye</v-icon>
              </v-btn>
            </v-hover>

          </v-col>
        </v-row>

        <v-card-text>
          <SubTable
            :father="subTableFather"
            :fields="props.subFields?props.subFields:[]"
            :headers="subTableHeaders"
            :name-space="props.subNameSpace"
            :store="props.subStore"
          />
        </v-card-text>

        <v-card-actions>
          <v-spacer />

          <v-btn
            color="primary"
            variant="outlined"
            @click="openSubTableModal = false"
          >Cerrar</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>
