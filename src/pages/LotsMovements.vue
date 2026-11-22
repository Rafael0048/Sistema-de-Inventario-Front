<script setup>
  import { computed, onMounted, ref, watch } from 'vue'
  import { useRoute } from 'vue-router'
  import { useLotStore } from '../stores/lotStore'

  const route = useRoute()

  const productFilter = route.query.product
  const lotStore = useLotStore()
  const loading = ref(false)
  const search = ref('')
  const itemsPerPage = ref(10)
  const filters = ref({
    search: '',
    type: null,
    userName: null,
    product: productFilter || null,
  })

  const movementTypes = ['ENTRADA', 'VENTA', 'AJUSTE POSITIVO', 'AJUSTE NEGATIVO']

  const headers = [
    { title: 'ID', key: 'movementId', sortable: false },
    { title: 'Producto', key: 'lot.product.name', sortable: false },
    { title: 'Tipo', key: 'movementType', sortable: false },
    { title: 'Cantidad', key: 'quantity', sortable: false },
    { title: 'Motivo', key: 'motive', sortable: false },
    { title: 'Usuario', key: 'user.userName', sortable: false },
    { title: 'Fecha', key: 'timeStamp', sortable: false },
  ]
  let timeoutId = null

  async function loadItems ({ page, itemsPerPage, sortBy, search }) {
    loading.value = true
    clearTimeout(timeoutId)

    timeoutId = setTimeout(async () => {
      try {
        await lotStore.getLotMovement(page, itemsPerPage, filters.value, sortBy)
      } catch (error) {
        console.error('Error cargando datos:', error)
      } finally {
        loading.value = false
      }
    }, 400)
  }

  function getChipColor (type) {
    switch (type) {
      case 'ENTRADA':
      case 'AJUSTE POSITIVO': {
        return 'success'
      }
      case 'VENTA': {
        return 'info'
      }
      case 'AJUSTE NEGATIVO': {
        return 'error'
      }
      default: {
        return 'warning'
      }
    }
  }

  function formatDate (dateString) {
    if (!dateString) return '-'
    const date = new Date(dateString)
    return new Intl.DateTimeFormat('es-ES', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(date)
  }
  watch(filters.value, async newVal => {
    await loadItems({ page: 1, itemsPerPage: itemsPerPage.value, sortBy: [], filters: newVal })
  }, { deep: true })

</script>

<template>
  <v-container class="pa-6" fluid>
    <v-row class="mb-4">
      <v-col class="d-flex justify-space-between align-center" cols="12">
        <div>
          <h1 class="text-h4 font-weight-bold primary--text">Movimientos de Inventario</h1>
          <p class="text-subtitle-1 text-medium-emphasis mb-0">Historial y trazabilidad de entradas, salidas y ajustes</p>
        </div>

      </v-col>
    </v-row>

    <v-row class="mb-6">
      <v-col cols="12" sm="3">
        <v-card border class="pa-4" elevation="0">
          <div class="d-flex align-center">
            <v-avatar class="me-4" color="success-lighten-4" size="48">
              <v-icon color="success" size="28">mdi-arrow-down-bold</v-icon>
            </v-avatar>

            <div>
              <div class="text-caption text-medium-emphasis">Total Entradas</div>
              <div class="text-h5 font-weight-bold text-success">+{{ lotStore.metrics.totalEntradas }} unidades</div>
            </div>
          </div>
        </v-card>
      </v-col>

      <v-col cols="12" sm="3">
        <v-card border class="pa-4" elevation="0">
          <div class="d-flex align-center">
            <v-avatar class="me-4" color="info-lighten-4" size="48">
              <v-icon color="info" size="28">mdi-cart-outline</v-icon>
            </v-avatar>

            <div>
              <div class="text-caption text-medium-emphasis">Total Ventas</div>
              <div class="text-h5 font-weight-bold text-info">{{ lotStore.metrics.totalVentas }} unidades</div>
            </div>
          </div>
        </v-card>
      </v-col>

      <v-col cols="12" sm="3">
        <v-card border class="pa-4" elevation="0">
          <div class="d-flex align-center">
            <v-avatar class="me-4" color="error-lighten-4" size="48">
              <v-icon color="error" size="28">mdi-alert-circle-outline</v-icon>
            </v-avatar>

            <div>
              <div class="text-caption text-medium-emphasis">Mermas y Ajustes (-)</div>
              <div class="text-h5 font-weight-bold text-error">{{ lotStore.metrics.totalAjustesNegativos }} unidades </div>
            </div>
          </div>
        </v-card>
      </v-col>

      <v-col cols="12" sm="3">
        <v-card border class="pa-4" elevation="0">
          <div class="d-flex align-center">
            <v-avatar class="me-4" color="error-lighten-4" size="48">
              <v-icon color="info" size="28">mdi-cog-refresh-outline</v-icon>
            </v-avatar>

            <div>
              <div class="text-caption text-medium-emphasis"> Ajustes (+)</div>
              <div class="text-h5 font-weight-bold text-info">{{ lotStore.metrics.totalAjustesPositivos }} unidades</div>
            </div>
          </div>
        </v-card>
      </v-col>
    </v-row>

    <v-card border class="pa-4 mb-6" elevation="0">
      <v-row>
        <v-col cols="12" md="3" sm="6">
          <v-text-field
            v-model="filters.search"
            autocomplete="off"
            clearable
            density="compact"
            hide-details
            label="Buscar por motivo"
            prepend-inner-icon="mdi-magnify"
            variant="outlined"
          />
        </v-col>

        <v-col cols="12" md="3" sm="6">
          <v-select
            v-model="filters.type"
            autocomplete="off"
            clearable
            density="compact"
            hide-details
            :items="movementTypes"
            label="Tipo de Movimiento"
            prepend-inner-icon="mdi-format-list-bulleted-type"
            variant="outlined"
          />
        </v-col>

        <v-col cols="12" md="3" sm="6">
          <v-text-field
            v-model="filters.userName"
            autocomplete="off"
            clearable
            density="compact"
            hide-details
            label="Filtrar por Usuario"
            prepend-inner-icon="mdi-account-circle-outline"
            variant="outlined"
          />
        </v-col>

        <v-col cols="12" md="3" sm="6">
          <v-text-field
            v-model="filters.product"
            autocomplete="off"
            clearable
            density="compact"
            hide-details
            label="Filtrar por producto"
            prepend-inner-icon="mdi-package-variant"
            variant="outlined"
          />
        </v-col>
      </v-row>
    </v-card>

    <v-card border elevation="0">
      <v-data-table-server
        class="custom-table flex-grow-1 d-flex flex-column"
        density="comfortable"
        :headers="headers"
        :items="lotStore.movements"
        :items-length="lotStore.movementsCount"
        :items-per-page-text="`Movimientos por página `"
        :loading="loading"
        :no-data-text="`No se han encontrado movimientos `"
        @update:options="loadItems"
      >
        <template #item.movementId="{ item }">
          <span class="font-weight-medium">{{ item.movementId }}</span>
        </template>

        <template #item.lot.product.name="{ item }">
          <div>
            <p>
              {{ item.lot?.product?.name ?? 'Sin producto' }}

            </p>

            <p>

              {{ item.lot ? `Lote # ${item.lot.lotId}` : 'Sin lote asignado' }}
            </p>

          </div>
        </template>

        <template #item.movementType="{ item }">
          <v-chip
            class="font-weight-medium"
            :color="getChipColor(item.movementType)"
            size="small"
            variant="tonal"
          >
            {{ item.movementType }}
          </v-chip>
        </template>

        <template #item.quantity="{ item }">
          <span :class="item.quantity > 0 ? 'text-success font-weight-bold' : 'text-error font-weight-bold'">
            {{ item.quantity > 0 ? `+${item.quantity}` : item.quantity }}
          </span>
        </template>

        <template #item.userId="{ item }">
          <div class="d-flex align-center">
            <v-icon class="me-1" size="small">mdi-account-circle-outline</v-icon>
            <span>{{ item.user.userName }}</span>
          </div>
        </template>

      </v-data-table-server>
    </v-card>
  </v-container>
</template>
<style scoped>
 .custom-table {
  border-radius: 12px !important;
  border: 1px solid rgba(255, 255, 255, 0.08) !important;
  background: #18181c !important;
  overflow: hidden;
}

:deep(.v-data-table-header) {
  background-color: #202026 !important;
}

:deep(.v-data-table-header th) {
  color: #a1a1aa !important;
  font-size: 0.75rem !important;
  font-weight: 700 !important;
  text-transform: uppercase !important;
  letter-spacing: 1px !important;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08) !important;
  padding: 16px !important;
}

/* --- FILAS Y CELDAS --- */
:deep(.v-data-table__td) {
  color: #e4e4e7 !important;
  font-size: 0.875rem !important;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04) !important;
  padding: 14px 16px !important;
  transition: background-color 0.2s ease;
}

:deep(.v-data-table__tr:hover .v-data-table__td) {
  background-color: rgba(255, 255, 255, 0.03) !important;
}

/* --- FOOTER / PAGINACIÓN --- */
:deep(.v-data-table-footer) {
  background-color: #18181c !important;
  border-top: 1px solid rgba(255, 255, 255, 0.08) !important;
  color: #a1a1aa !important;
}

</style>
