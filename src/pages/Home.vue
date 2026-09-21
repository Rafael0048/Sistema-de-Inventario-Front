<script setup>
import { onMounted } from 'vue'
import { useDashboardStore } from '@/stores/dashboardStore'

const dashboardStore = useDashboardStore()

onMounted(() => {
  dashboardStore.getDashboardData()
})
</script>

<template>
  <v-container fluid class="pa-6">
    <v-row class="mb-2" align="center" justify="space-between">
      <v-col cols="12" sm="8">
        <h1 class="text-h4 font-weight-bold">Dashboard de Operaciones</h1>
        <p class="text-subtitle-1 text-medium-emphasis">Métricas clave de compras, deudas e inventario</p>
      </v-col>
      <v-col cols="12" sm="4" class="text-sm-end">
        <v-btn
          color="primary"
          prepend-icon="mdi-refresh"
          :loading="dashboardStore.loading"
          @click="dashboardStore.getDashboardData"
        >
          Actualizar
        </v-btn>
      </v-col>
    </v-row>

    <v-alert v-if="dashboardStore.error" type="error" variant="tonal" class="mb-4">
      {{ dashboardStore.error }}
    </v-alert>

    <v-row dense class="mb-3">
        <v-col cols="12" class="d-flex ga-2 flex-wrap align-center">
          <span class="text-caption text-medium-emphasis font-weight-bold mr-2">Rangos rápidos:</span>
          
          <v-btn
            size="small"
            variant="tonal"
            color="primary"
            @click="dashboardStore.setPresetRange('today')"
          >
            Hoy
          </v-btn>

          <v-btn
            size="small"
            variant="tonal"
            color="primary"
            @click="dashboardStore.setPresetRange('month')"
          >
            Este Mes
          </v-btn>

          <v-btn
            size="small"
            variant="tonal"
            color="primary"
            @click="dashboardStore.setPresetRange('year')"
          >
            Año Actual
          </v-btn>
        </v-col>
      </v-row>
    <!-- Tarjetas KPI Principales -->
     <v-card  class="pa-4 mb-6">
      <v-row align="center" dense>
        <v-col cols="12" sm="4" md="3">
          <v-text-field
            v-model="dashboardStore.startDate"
            label="Fecha Inicio"
            type="date"
            density="compact"
            variant ="solo-filled"
            hide-details
          />
        </v-col>

        <v-col cols="12" sm="4" md="3">
          <v-text-field
            v-model="dashboardStore.endDate"
            label="Fecha Fin"
            type="date"
            density="compact"
            variant ="solo-filled"
            hide-details
          />
        </v-col>

        <v-col cols="12" sm="4" md="6" class="d-flex ga-2">
          <v-btn
            color="primary"
            prepend-icon="mdi-filter"
            :loading="dashboardStore.loading"
            @click="dashboardStore.getDashboardData()"
          >
            Filtrar
          </v-btn>

          <v-btn
            variant="tonal"
            color="secondary"
            prepend-icon="mdi-refresh"
            @click="dashboardStore.resetDates()"
          >
            Limpiar
          </v-btn>
        </v-col>
      </v-row>
    </v-card>
    <v-row>
      <v-col cols="12" md="4">
        <v-card >
          <v-card-item title="Clientes Registrados">
            <template #prepend>
              <v-icon color="info" size="x-large" icon="mdi-account-group" />
            </template>
            <div class="text-h4 font-weight-bold mt-2">
              {{ dashboardStore.kpis.totalClients }}
            </div>
          </v-card-item>
          <v-card-item title="Proveedores Totales">
            <template #prepend>
              <v-icon color="primary" size="x-large" icon="mdi-truck-delivery" />
            </template>
            <div class="text-h4 font-weight-bold mt-2">
              {{ dashboardStore.kpis.totalProviders }}
            </div>
            <v-chip color="warning" size="x-small" class="mt-1">
              {{ dashboardStore.kpis.pendingProvidersCount }} con saldo pendiente
            </v-chip>
          </v-card-item>
        </v-card>

      </v-col>
      

    <v-col cols="12" md="4">
      <v-card class="pa-4 rounded-lg h-100" elevation="1">
        <div class="text-h4 font-weight-bold">
          ${{ dashboardStore.kpis.totalSalesAmount?.toLocaleString() || '0' }}
        </div>
        <div class="text-caption text-medium-emphasis mb-3">Ventas</div>

        <div style="height: 70px;">
          <apexchart
            type="area"
            height="100%"
            :options="dashboardStore.getSparklineOptions('#4CAF50')"
            :series="dashboardStore.salesSeries"
          />
        </div>
      </v-card>
    </v-col>

    <v-col cols="12" md="4">
      <v-card class="pa-4 rounded-lg h-100" elevation="1" >
        <div class="text-h4 font-weight-bold">
          ${{ dashboardStore.kpis.totalPurchasesAmount?.toLocaleString() || '0' }}
        </div>
        <div class="text-caption text-medium-emphasis mb-3">Compras</div>

        <div style="height: 70px;">
          <apexchart
            type="area"
            height="100%"
            :options="dashboardStore.getSparklineOptions('#FF6384')"
            :series="dashboardStore.expensesSeries"
          />
        </div>
      </v-card>
    </v-col>
  </v-row>
      <v-row >



    </v-row>

    <v-row class="mt-4">
      <v-col cols="12" md="5">
        <v-card  class="pa-4 h-100">
          <v-card-title class="text-subtitle-1 font-weight-bold">
            Distribución de Pagos vs. Deuda
          </v-card-title>
          <v-card-text class="d-flex justify-center align-center" style="min-height: 320px;">
            <apexchart
              width="100%"
              type="donut"
              :options="dashboardStore.chartBalanceOptions"
              :series="dashboardStore.chartBalanceSeries"
            />
          </v-card-text>
        </v-card>
      </v-col>

      <v-col cols="12" md="7">
        <v-card  class="pa-4 h-100">
          <v-card-title class="text-subtitle-1 font-weight-bold">
            Comparativa Financiera General
          </v-card-title>
          <v-card-text style="min-height: 320px;">
            <apexchart
              height="300"
              type="bar"
              :options="dashboardStore.chartBarOptions"
              :series="dashboardStore.chartBarSeries"
            />
          </v-card-text>
        </v-card>
        
      </v-col>
    </v-row>
    <v-row class="mt-4">
      <v-col cols="12" md="12">
        <v-card  class="pa-4">
          <v-card-title class="text-subtitle-1 font-weight-bold">
            Top 5 Productos Más Vendidos
          </v-card-title>
          <v-card-text style="min-height: 320px;">
            <apexchart
              height="300"
              :options="dashboardStore.topSellingOptions"
              :series="dashboardStore.topSellingSeries"
            />
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>

  </v-container>
</template>