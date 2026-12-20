<script setup>
  import { computed, onMounted } from 'vue'
  import { useAuthStore } from '@/stores/authStore'
  import { useDashboardStore } from '@/stores/dashboardStore'

  const dashboardStore = useDashboardStore()
  const authStore = useAuthStore()
  // El Vendedor recibe del backend una versión reducida, sin datos financieros
  const isAdmin = computed(() => authStore.hasRole('Administrador'))
  const formatMoney = value => `${Number(value || 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

  onMounted(() => {
    dashboardStore.getDashboardData()
  })
</script>

<template>
  <v-container class="pa-6" fluid>
    <v-row align="center" class="mb-2" justify="space-between">
      <v-col cols="12" sm="8">
        <h1 class="text-h4 font-weight-bold">Dashboard de Operaciones</h1>

        <p class="text-subtitle-1 text-medium-emphasis">
          {{ isAdmin ? 'Métricas clave de compras, deudas e inventario' : 'Resumen de ventas, clientes e inventario' }}
        </p>
      </v-col>

      <v-col class="text-sm-end" cols="12" sm="4">
        <v-btn
          color="primary"
          :loading="dashboardStore.loading"
          prepend-icon="mdi-refresh"
          @click="dashboardStore.getDashboardData"
        >
          Actualizar
        </v-btn>
      </v-col>
    </v-row>

    <v-row class="mb-3" dense>
      <v-col class="d-flex ga-2 flex-wrap align-center" cols="12">
        <span class="text-caption text-medium-emphasis font-weight-bold mr-2">Rangos rápidos:</span>

        <v-btn
          color="primary"
          size="small"
          variant="tonal"
          @click="dashboardStore.setPresetRange('today')"
        >
          Hoy
        </v-btn>

        <v-btn
          color="primary"
          size="small"
          variant="tonal"
          @click="dashboardStore.setPresetRange('month')"
        >
          Este Mes
        </v-btn>

        <v-btn
          color="primary"
          size="small"
          variant="tonal"
          @click="dashboardStore.setPresetRange('year')"
        >
          Año Actual
        </v-btn>
      </v-col>
    </v-row>
    <!-- Tarjetas KPI Principales -->
    <v-card class="pa-4 mb-6">
      <v-row align="center" dense>
        <v-col cols="12" md="3" sm="4">
          <v-text-field
            v-model="dashboardStore.startDate"
            density="compact"
            hide-details
            label="Fecha Inicio"
            type="date"
            variant="solo-filled"
          />
        </v-col>

        <v-col cols="12" md="3" sm="4">
          <v-text-field
            v-model="dashboardStore.endDate"
            density="compact"
            hide-details
            label="Fecha Fin"
            type="date"
            variant="solo-filled"
          />
        </v-col>

        <v-col class="d-flex ga-2" cols="12" md="6" sm="4">
          <v-btn
            color="primary"
            :loading="dashboardStore.loading"
            prepend-icon="mdi-filter"
            @click="dashboardStore.getDashboardData()"
          >
            Filtrar
          </v-btn>

          <v-btn
            color="secondary"
            prepend-icon="mdi-refresh"
            variant="tonal"
            @click="dashboardStore.resetDates()"
          >
            Limpiar
          </v-btn>
        </v-col>
      </v-row>
    </v-card>

    <v-row v-if="!isAdmin">
      <v-col cols="12" md="4">
        <v-card class="h-100">
          <v-card-item title="Clientes Registrados">
            <template #prepend>
              <v-icon color="info" icon="mdi-account-group" size="x-large" />
            </template>

            <div class="text-h4 font-weight-bold mt-2">
              {{ dashboardStore.kpis.totalClients ?? 0 }}
            </div>
          </v-card-item>
        </v-card>
      </v-col>

      <v-col cols="12" md="4">
        <v-card class="h-100">
          <v-card-item title="Ventas Registradas">
            <template #prepend>
              <v-icon color="success" icon="mdi-cash-register" size="x-large" />
            </template>

            <div class="text-h4 font-weight-bold mt-2">
              {{ dashboardStore.kpis.salesCount ?? 0 }}
            </div>
          </v-card-item>
        </v-card>
      </v-col>

      <v-col cols="12" md="4">
        <v-card class="h-100">
          <v-card-item title="Productos con Stock Bajo">
            <template #prepend>
              <v-icon color="warning" icon="mdi-package-variant-closed-remove" size="x-large" />
            </template>

            <div class="text-h4 font-weight-bold mt-2">
              {{ dashboardStore.kpis.lowStockProductsCount ?? 0 }}
            </div>

            <div class="text-caption text-medium-emphasis">En o por debajo de su stock mínimo</div>
          </v-card-item>
        </v-card>
      </v-col>
    </v-row>

    <v-row v-if="isAdmin">
      <v-col cols="12" lg="3" sm="6">
        <v-card>
          <v-card-item title="Clientes Registrados">
            <template #prepend>
              <v-icon color="info" icon="mdi-account-group" size="x-large" />
            </template>

            <div class="text-h4 font-weight-bold mt-2">
              {{ dashboardStore.kpis.totalClients }}
            </div>
          </v-card-item>

          <v-card-item title="Proveedores Totales">
            <template #prepend>
              <v-icon color="primary" icon="mdi-truck-delivery" size="x-large" />
            </template>

            <div class="text-h4 font-weight-bold mt-2">
              {{ dashboardStore.kpis.totalProviders }}
            </div>

            <v-chip class="mt-1" color="warning" size="x-small">
              {{ dashboardStore.kpis.pendingProvidersCount }} con saldo pendiente
            </v-chip>
          </v-card-item>
        </v-card>

      </v-col>

      <v-col cols="12" lg="3" sm="6">
        <v-card class="pa-4 rounded-lg h-100" elevation="1">
          <div class="text-h4 font-weight-bold">
            {{ formatMoney(dashboardStore.kpis.totalSalesAmount) }}
          </div>

          <div class="text-caption text-medium-emphasis mb-3">Ventas</div>

          <div style="height: 70px;">
            <apexchart
              height="100%"
              :options="dashboardStore.getSparklineOptions('#4CAF50', dashboardStore.kpis.salesDates)"
              :series="dashboardStore.salesSeries"
              type="area"
            />
          </div>
        </v-card>
      </v-col>

      <v-col cols="12" lg="3" sm="6">
        <v-card class="pa-4 rounded-lg h-100" elevation="1">
          <div class="text-h4 font-weight-bold">
            {{ formatMoney(dashboardStore.kpis.totalPurchasesAmount) }}
          </div>

          <div class="text-caption text-medium-emphasis">Compras directas</div>

          <div class="text-caption text-medium-emphasis mb-2">Solo mercancía</div>

          <div style="height: 70px;">
            <apexchart
              height="100%"
              :options="dashboardStore.getSparklineOptions('#1867C0', dashboardStore.kpis.purchasesDates)"
              :series="dashboardStore.expensesSeries"
              type="area"
            />
          </div>
        </v-card>
      </v-col>

      <v-col cols="12" lg="3" sm="6">
        <v-card class="pa-4 rounded-lg h-100" elevation="1">
          <div class="text-h4 font-weight-bold">
            {{ formatMoney(dashboardStore.kpis.totalRealPurchasesAmount) }}
          </div>

          <div class="text-caption text-medium-emphasis">Gastos totales</div>

          <div class="text-caption text-medium-emphasis mb-2">
            Incluye {{ formatMoney(dashboardStore.kpis.totalPurchaseExpenses) }} en gastos varios
          </div>

          <div style="height: 70px;">
            <apexchart
              height="100%"
              :options="dashboardStore.getSparklineOptions('#FF6384', dashboardStore.kpis.realPurchasesDates)"
              :series="dashboardStore.realExpensesSeries"
              type="area"
            />
          </div>
        </v-card>
      </v-col>
    </v-row>

    <v-row />

    <!-- Resultado del período (solo Administrador) -->
    <v-row v-if="isAdmin" class="mt-1">
      <v-col cols="12" md="3" sm="6">
        <v-card class="pa-4 h-100">
          <div class="text-caption text-medium-emphasis">Ganancia bruta</div>

          <div class="text-h5 font-weight-bold" :class="dashboardStore.kpis.totalProfit < 0 ? 'text-error' : 'text-success'">
            {{ formatMoney(dashboardStore.kpis.totalProfit) }}
          </div>

          <div class="text-caption text-medium-emphasis">
            Margen {{ dashboardStore.kpis.profitMargin ?? 0 }}% · Costo de lo vendido {{ formatMoney(dashboardStore.kpis.costOfGoodsSold) }}
          </div>

          <v-divider class="my-2" />

          <div class="d-flex justify-space-between align-center text-caption">
            <span class="text-medium-emphasis">Gastos op.: {{ formatMoney(dashboardStore.kpis.totalOperatingExpenses) }}</span>

            <span class="font-weight-bold" :class="(dashboardStore.kpis.netProfit ?? 0) < 0 ? 'text-error' : 'text-success'">
              Neta: {{ formatMoney(dashboardStore.kpis.netProfit) }}
            </span>
          </div>
        </v-card>
      </v-col>

      <v-col cols="12" md="3" sm="6">
        <v-card class="pa-4 h-100">
          <div class="text-caption text-medium-emphasis">Por cobrar a clientes</div>
          <div class="text-h5 font-weight-bold text-warning">{{ formatMoney(dashboardStore.kpis.totalPendingPayments) }}</div>
          <div class="text-caption text-medium-emphasis">{{ dashboardStore.kpis.salesCount ?? 0 }} ventas en el período</div>
        </v-card>
      </v-col>

      <v-col cols="12" md="3" sm="6">
        <v-card class="pa-4 h-100">
          <div class="text-caption text-medium-emphasis">Por pagar a proveedores</div>
          <div class="text-h5 font-weight-bold text-error">{{ formatMoney(dashboardStore.kpis.totalDebt) }}</div>
          <div class="text-caption text-medium-emphasis">{{ dashboardStore.kpis.pendingProvidersCount ?? 0 }} proveedores con saldo</div>
        </v-card>
      </v-col>

      <v-col cols="12" md="3" sm="6">
        <v-card class="pa-4 h-100">
          <div class="text-caption text-medium-emphasis">Productos con stock bajo</div>
          <div class="text-h5 font-weight-bold">{{ dashboardStore.kpis.lowStockProductsCount ?? 0 }}</div>
          <div class="text-caption text-medium-emphasis">En o por debajo de su stock mínimo</div>
        </v-card>
      </v-col>
    </v-row>

    <v-row v-if="isAdmin" class="mt-4">
      <v-col cols="12" md="5">
        <v-card class="pa-4 h-100">
          <v-card-title class="text-subtitle-1 font-weight-bold">
            Cuentas por Cobrar (ventas del período)
          </v-card-title>

          <v-card-text class="d-flex justify-center align-center" style="min-height: 320px;">
            <apexchart
              :options="dashboardStore.chartBalanceOptions"
              :series="dashboardStore.chartBalanceSeries"
              type="donut"
              width="100%"
            />
          </v-card-text>
        </v-card>
      </v-col>

      <v-col cols="12" md="7">
        <v-card class="pa-4 h-100">
          <v-card-title class="text-subtitle-1 font-weight-bold">
            Cuentas por Pagar a Proveedores
          </v-card-title>

          <v-card-text style="min-height: 320px;">
            <apexchart
              height="300"
              :options="dashboardStore.chartBarOptions"
              :series="dashboardStore.chartBarSeries"
              type="bar"
            />
          </v-card-text>
        </v-card>

      </v-col>
    </v-row>

    <v-row class="mt-4">
      <v-col cols="12" md="12">
        <v-card class="pa-4">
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
