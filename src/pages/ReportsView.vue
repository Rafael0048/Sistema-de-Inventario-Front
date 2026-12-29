<script setup>
  import { computed, ref, watch } from 'vue'
  import { useAlertStore } from '../stores/alertStore'
  import { OPERATING_EXPENSE_CATEGORIES } from '../stores/cashStore'
  import apiCall from '../utiliy/ApiCall'
  import { localDate } from '../utiliy/dates'
  import { exportToExcel } from '../utiliy/exportExcel'
  import { formatDate, formatMoney, formatNumber } from '../utiliy/format'
  import { BUSINESS_NAME, htmlTable, printHtml } from '../utiliy/printHtml'

  const alertStore = useAlertStore()

  // Definición de cada reporte: endpoint, columnas (tabla, Excel y PDF) y totales a mostrar
  const REPORTS = {
    receivables: {
      title: 'Cuentas por cobrar',
      icon: 'mdi-account-cash',
      url: '/reportes/cuentas-por-cobrar',
      usesDates: true,
      usesPendingFilter: true,
      columns: [
        { header: 'Cliente', key: 'clientName', width: 28 },
        { header: 'Identificación', key: 'identification', width: 16 },
        { header: 'Teléfono', key: 'phone', width: 16 },
        { header: 'Ventas', key: 'salesCount', format: 'number' },
        { header: 'Ventas con saldo', key: 'pendingSales', format: 'number' },
        { header: 'Saldo más antiguo', key: 'oldestPendingDate', format: 'date' },
        { header: 'Total vendido', key: 'total', format: 'money' },
        { header: 'Cobrado', key: 'paid', format: 'money' },
        { header: 'Pendiente', key: 'pending', format: 'money' },
      ],
      summary: totals => [
        ['Total vendido', formatMoney(totals.total)],
        ['Cobrado', formatMoney(totals.paid)],
        ['Pendiente por cobrar', formatMoney(totals.pending)],
      ],
      mapRow: row => ({ ...row, clientName: `${row.name || ''} ${row.lastName || ''}`.trim() }),
    },
    payables: {
      title: 'Cuentas por pagar',
      icon: 'mdi-truck-delivery',
      url: '/reportes/cuentas-por-pagar',
      usesDates: true,
      usesPendingFilter: true,
      columns: [
        { header: 'Proveedor', key: 'name', width: 28 },
        { header: 'Teléfono', key: 'phone', width: 16 },
        { header: 'Compras', key: 'purchasesCount', format: 'number' },
        { header: 'Compras con saldo', key: 'pendingPurchases', format: 'number' },
        { header: 'Saldo más antiguo', key: 'oldestPendingDate', format: 'date' },
        { header: 'Total comprado', key: 'total', format: 'money' },
        { header: 'Pagado', key: 'paid', format: 'money' },
        { header: 'Pendiente', key: 'pending', format: 'money' },
      ],
      summary: totals => [
        ['Total comprado', formatMoney(totals.total)],
        ['Pagado', formatMoney(totals.paid)],
        ['Pendiente por pagar', formatMoney(totals.pending)],
      ],
    },
    inventory: {
      title: 'Inventario valorizado',
      icon: 'mdi-package-variant',
      url: '/reportes/inventario',
      usesDates: false,
      columns: [
        { header: 'Producto', key: 'name', width: 28 },
        { header: 'Stock', key: 'stock', format: 'number' },
        { header: 'Stock mínimo', key: 'minStock', format: 'number' },
        { header: 'Estado', key: 'stockStatus', width: 14 },
        { header: 'Costo promedio', key: 'averageCost', format: 'money' },
        { header: 'Último costo', key: 'lastCost', format: 'money' },
        { header: 'Margen %', key: 'marginPercent', format: 'percent' },
        { header: 'Precio recomendado', key: 'recommendedPrice', format: 'money', width: 20 },
        { header: 'Precio de venta', key: 'effectivePrice', format: 'money', width: 18 },
        { header: 'Valor a costo', key: 'stockValue', format: 'money', width: 16 },
        { header: 'Valor a precio de venta', key: 'saleValue', format: 'money', width: 24 },
      ],
      summary: totals => [
        ['Unidades en stock', formatNumber(totals.stock, 0)],
        ['Valor a costo', formatMoney(totals.stockValue)],
        ['Valor a precio de venta', formatMoney(totals.saleValue)],
        ['Productos con stock bajo', formatNumber(totals.lowStockCount, 0)],
      ],
      mapRow: row => ({
        ...row,
        stockStatus: row.lowStock ? 'Stock bajo' : 'OK',
        effectivePrice: row.effectivePrice,
      }),
    },
    purchasesExpenses: {
      title: 'Compras y gastos',
      icon: 'mdi-cart-variant',
      url: '/reportes/compras-gastos',
      usesDates: true,
      columns: [
        { header: 'Compra #', key: 'purchaseLabel', width: 12 },
        { header: 'Fecha', key: 'date', format: 'date' },
        { header: 'Proveedor', key: 'providerName', width: 24 },
        { header: 'Factura', key: 'supplierInvoiceNumber', width: 14 },
        { header: 'Unidades', key: 'units', format: 'number' },
        { header: 'Compras directas', key: 'directTotal', format: 'money', width: 18 },
        { header: 'Grupo de gastos', key: 'expenseGroupName', width: 22 },
        { header: 'Gastos varios', key: 'expensesTotal', format: 'money', width: 16 },
        { header: 'Gasto / ud.', key: 'avgExpensePerUnit', format: 'money', width: 14 },
        { header: 'Costo real total', key: 'realTotal', format: 'money', width: 18 },
        { header: 'Estado', key: 'status', width: 12 },
      ],
      summary: totals => [
        ['Compras directas', formatMoney(totals.directTotal)],
        ['Gastos varios', formatMoney(totals.expensesTotal)],
        ['Costo real total', formatMoney(totals.realTotal)],
        ['Unidades compradas', formatNumber(totals.units, 0)],
      ],
      mapRow: row => ({ ...row, purchaseLabel: `#${row.purchaseId}` }),
    },
    operatingExpenses: {
      title: 'Gastos operativos',
      icon: 'mdi-cash-minus',
      url: '/reportes/gastos-operativos',
      usesDates: true,
      usesCategoryFilter: true,
      columns: [
        { header: 'Fecha', key: 'date', format: 'date' },
        { header: 'Categoría', key: 'category', width: 22 },
        { header: 'Descripción', key: 'description', width: 30 },
        { header: 'Método', key: 'method', width: 16 },
        { header: 'USD', key: 'dolarValue', format: 'money' },
        { header: 'Bs.', key: 'bsValue', format: 'money' },
        { header: 'Tasa Bs/$', key: 'exchangeRate', format: 'number' },
        { header: 'Usuario', key: 'userName', width: 14 },
      ],
      summary: totals => [
        ['Total USD', formatMoney(totals.dolarValue)],
        ['Total Bs.', formatMoney(totals.bsValue, 'Bs. ')],
        ['Registros', formatNumber(totals.count, 0)],
      ],
    },
    payments: {
      title: 'Historial de pagos',
      icon: 'mdi-cash-multiple',
      url: '/reportes/pagos',
      usesDates: true,
      usesTypeFilter: true,
      columns: [
        { header: 'Fecha', key: 'date', format: 'date' },
        { header: 'Tipo', key: 'type', width: 16 },
        { header: 'Documento', key: 'documentLabel', width: 14 },
        { header: 'Cliente / Proveedor / Concepto', key: 'party', width: 28 },
        { header: 'Método', key: 'method', width: 16 },
        { header: 'Estado', key: 'status', width: 14 },
        { header: 'USD', key: 'dolarValue', format: 'money' },
        { header: 'Bs.', key: 'bsValue', format: 'money' },
        { header: 'Tasa Bs/$', key: 'exchangeRate', format: 'number' },
      ],
      summary: totals => [
        ['Cobrado a clientes (confirmado)', formatMoney(totals.received)],
        ['Pagado a proveedores (confirmado)', formatMoney(totals.paidOut)],
        ['Gastos operativos', formatMoney(totals.operatingExpenses)],
        ['Flujo neto', formatMoney(totals.netCashFlow)],
      ],
      mapRow: row => ({
        ...row,
        documentLabel: row.type === 'Gasto operativo'
          ? `Gasto #${row.documentId}`
          : `${row.type === 'Venta' ? 'Venta' : 'Compra'} #${row.documentId}`,
      }),
    },
  }

  const tab = ref('receivables')
  const startDate = ref(null)
  const endDate = ref(null)
  const onlyPending = ref(true)
  const paymentType = ref('todos')
  const expenseCategory = ref(null)
  const loading = ref(false)
  const exporting = ref(false)
  const rows = ref([])
  const totals = ref({})

  const report = computed(() => REPORTS[tab.value])
  const tableHeaders = computed(() => report.value.columns.map(column => ({
    title: column.header,
    key: column.key,
    align: ['money', 'number', 'percent'].includes(column.format) ? 'end' : 'start',
  })))

  function cellValue (column, value) {
    if (column.format === 'money') return formatMoney(value)
    if (column.format === 'date') return formatDate(value)
    if (column.format === 'percent') return value === null || value === undefined ? '—' : `${Number(value)}%`
    if (column.format === 'number') return formatNumber(value)
    return value ?? '—'
  }

  async function loadReport () {
    loading.value = true
    try {
      const params = {}
      if (report.value.usesDates) {
        params.startDate = startDate.value || undefined
        params.endDate = endDate.value || undefined
      }
      if (report.value.usesPendingFilter) params.onlyPending = onlyPending.value
      if (report.value.usesTypeFilter) params.type = paymentType.value
      if (report.value.usesCategoryFilter) params.category = expenseCategory.value || undefined
      const response = await apiCall('get', report.value.url, params)
      const mapRow = report.value.mapRow
      rows.value = mapRow ? response.data.rows.map(row => mapRow(row)) : response.data.rows
      totals.value = response.data.totals || {}
    } catch (error) {
      rows.value = []
      totals.value = {}
      alertStore.showAlert(
        'error',
        error?.message,
        report.value?.title ? `Fallo al generar: ${report.value.title}` : 'Fallo al generar el reporte',
      )
    } finally {
      loading.value = false
    }
  }

  watch([tab, onlyPending, paymentType, expenseCategory], loadReport, { immediate: true })

  function setMonth () {
    const today = new Date()
    startDate.value = localDate(new Date(today.getFullYear(), today.getMonth(), 1))
    endDate.value = localDate(new Date(today.getFullYear(), today.getMonth() + 1, 0))
    loadReport()
  }
  function clearDates () {
    startDate.value = null
    endDate.value = null
    loadReport()
  }

  const periodLabel = computed(() => {
    if (!report.value.usesDates || (!startDate.value && !endDate.value)) return 'Todo el período'
    return `Del ${startDate.value ? formatDate(startDate.value) : 'inicio'} al ${endDate.value ? formatDate(endDate.value) : 'hoy'}`
  })

  async function exportExcel () {
    exporting.value = true
    try {
      await exportToExcel({
        filename: `${report.value.title.toLowerCase().replaceAll(' ', '-')}-${localDate()}`,
        sheetName: report.value.title,
        title: `${BUSINESS_NAME} · ${report.value.title} · ${periodLabel.value}`,
        columns: report.value.columns,
        rows: rows.value,
        totals: tab.value === 'payments' ? null : totals.value,
      })
    } catch (error) {
      alertStore.showAlert('error', error.message || String(error), 'Fallo al exportar a Excel')
    } finally {
      exporting.value = false
    }
  }

  function exportPdf () {
    const summary = report.value.summary(totals.value)
      .map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`)
      .join('')
    printHtml(report.value.title, `
    <div class="header">
      <div><h1>${BUSINESS_NAME}</h1><div class="muted">${report.value.title}</div></div>
      <div style="text-align:right"><div>${periodLabel.value}</div><div class="muted">Generado: ${new Date().toLocaleString('es-VE')}</div></div>
    </div>
    <div class="totals" style="margin-left:0;max-width:360px;width:100%">${summary}</div>
    ${htmlTable(report.value.columns.map(c => ({
      ...c,
      format: c.format === 'percent' ? v => (v === null || v === undefined ? '—' : `${Number(v)}%`) : (c.format === 'number' ? v => formatNumber(v) : c.format),
    })), rows.value, tab.value === 'payments' ? null : totals.value)}
  `)
  }
</script>

<template>
  <v-container class="pa-3 pa-sm-6 pb-16" fluid>
    <div class="d-flex flex-wrap justify-space-between align-center ga-3 mb-4">
      <div>
        <h1 class="text-h4 font-weight-bold">Reportes</h1>
        <p class="text-subtitle-2 text-grey">Cuentas por cobrar y por pagar, inventario valorizado, compras/gastos y flujo de pagos</p>
      </div>

      <div class="d-flex flex-wrap ga-2">
        <v-btn
          color="success"
          :disabled="loading || rows.length === 0"
          :loading="exporting"
          prepend-icon="mdi-microsoft-excel"
          variant="tonal"
          @click="exportExcel"
        >
          Excel
        </v-btn>

        <v-btn
          color="error"
          :disabled="loading || rows.length === 0"
          prepend-icon="mdi-file-pdf-box"
          variant="tonal"
          @click="exportPdf"
        >
          PDF / Imprimir
        </v-btn>
      </div>
    </div>

    <v-tabs v-model="tab" class="mb-4" color="primary" show-arrows>
      <v-tab v-for="(definition, key) in REPORTS" :key="key" :prepend-icon="definition.icon" :value="key">
        {{ definition.title }}
      </v-tab>
    </v-tabs>

    <v-card border class="pa-4 mb-4" elevation="0">
      <v-row align="center" dense>
        <template v-if="report.usesDates">
          <v-col cols="12" md="3" sm="6">
            <v-text-field
              v-model="startDate"
              density="compact"
              hide-details
              label="Desde"
              type="date"
              variant="solo-filled"
            />
          </v-col>

          <v-col cols="12" md="3" sm="6">
            <v-text-field
              v-model="endDate"
              density="compact"
              hide-details
              label="Hasta"
              type="date"
              variant="solo-filled"
            />
          </v-col>

          <v-col class="d-flex flex-wrap ga-2" cols="12" md="auto">
            <v-btn color="primary" :loading="loading" prepend-icon="mdi-filter" @click="loadReport">Filtrar</v-btn>
            <v-btn variant="tonal" @click="setMonth">Este mes</v-btn>
            <v-btn variant="text" @click="clearDates">Todo</v-btn>
          </v-col>
        </template>

        <v-col v-if="report.usesPendingFilter" cols="12" md="auto">
          <v-switch
            v-model="onlyPending"
            color="primary"
            density="compact"
            hide-details
            inset
            label="Solo con saldo pendiente"
          />
        </v-col>

        <v-col v-if="report.usesTypeFilter" cols="12" md="3">
          <v-select
            v-model="paymentType"
            density="compact"
            hide-details
            :items="[{ title: 'Todos (ventas, compras y gastos)', value: 'todos' }, { title: 'Solo ventas', value: 'ventas' }, { title: 'Solo compras', value: 'compras' }, { title: 'Solo gastos operativos', value: 'gastos' }]"
            label="Tipo"
            variant="solo-filled"
          />
        </v-col>

        <v-col v-if="report.usesCategoryFilter" cols="12" md="3">
          <v-select
            v-model="expenseCategory"
            clearable
            density="compact"
            hide-details
            :items="OPERATING_EXPENSE_CATEGORIES"
            label="Categoría"
            variant="solo-filled"
          />
        </v-col>

        <v-col v-if="!report.usesDates" cols="12">
          <span class="text-caption text-medium-emphasis">
            Stock y costos actuales. El precio recomendado es el costo base (el mayor entre el costo promedio del stock y el último costo) más el margen del producto.
          </span>
        </v-col>
      </v-row>
    </v-card>

    <v-row class="mb-4" dense>
      <v-col
        v-for="[label, value] in report.summary(totals)"
        :key="label"
        cols="12"
        md="3"
        sm="6"
      >
        <v-card border class="pa-3" elevation="0">
          <div class="text-caption text-medium-emphasis">{{ label }}</div>
          <div class="text-h6 font-weight-bold">{{ value }}</div>
        </v-card>
      </v-col>
    </v-row>

    <v-card class="transparent-table" elevation="0">
      <v-data-table
        class="custom-table"
        density="comfortable"
        :headers="tableHeaders"
        hover
        :items="rows"
        :items-per-page="25"
        items-per-page-text="Filas por página"
        :loading="loading"
        no-data-text="No hay datos para este reporte"
      >
        <template v-for="column in report.columns" :key="column.key" #[`item.${column.key}`]="{ item }">
          <span
            :class="{
              'text-error font-weight-bold': (column.key === 'pending' && item.pending > 0) || (column.key === 'stockStatus' && item.lowStock),
              'text-warning': column.key === 'effectivePrice' && item.belowCost,
            }"
          >
            {{ cellValue(column, item[column.key]) }}
          </span>
        </template>
      </v-data-table>
    </v-card>
  </v-container>
</template>
