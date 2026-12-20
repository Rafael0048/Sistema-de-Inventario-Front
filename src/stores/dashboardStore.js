import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import apiCall from '../utiliy/ApiCall'
import { localDate } from '../utiliy/dates'
import { useAlertStore } from './alertStore'

export const useDashboardStore = defineStore('dashboard', () => {
  const alertStore = useAlertStore()
  const url = '/dashboard'
  const startDate = ref(null)
  const endDate = ref(null)
  const loading = ref(false)
  const kpis = ref({
    totalClients: 0,
    totalProviders: 0,
    totalPurchasesAmount: 0,
    totalPurchaseExpenses: 0,
    totalRealPurchasesAmount: 0,
    totalPaymentsAmount: 0,
    totalDebt: 0,
    pendingProvidersCount: 0,
    lowStockLotsCount: 0,
    totalSalesAmount: 0,
    totalProfit: 0,
    totalOperatingExpenses: 0,
    netProfit: 0,
    netMargin: 0,
    totalPendingPayments: 0,
    totalPaymentsProviderAmount: 0,
    salesData: [],
    purchasesData: [],
    realPurchasesData: [],
    realPurchasesDates: [],
  })
  const topSellingProducts = ref([])

  async function getDashboardData () {
    loading.value = true
    try {
      const params = {
        startDate: startDate.value,
        endDate: endDate.value,

      }
      const response = await apiCall('get', url, params)

      if (response.data && response.data.kpis) {
        kpis.value = response.data.kpis
      }
      if (response.data && response.data.topSellingProducts) {
        topSellingProducts.value = response.data.topSellingProducts
      }
      console.log(response.data)
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al obtener información del dashboard')
    } finally {
      loading.value = false
    }
  }
  const formatDate = date => localDate(date)
  function setPresetRange (preset) {
    const today = new Date()
    const year = today.getFullYear()
    const month = today.getMonth()

    switch (preset) {
      case 'today': {
        const dateStr = formatDate(today)
        startDate.value = dateStr
        endDate.value = dateStr

        break
      }
      case 'month': {
        const firstDay = new Date(year, month, 1)
        const lastDay = new Date(year, month + 1, 0)
        startDate.value = formatDate(firstDay)
        endDate.value = formatDate(lastDay)

        break
      }
      case 'year': {
        const firstDay = new Date(year, 0, 1)
        const lastDay = new Date(year, 11, 31)
        startDate.value = formatDate(firstDay)
        endDate.value = formatDate(lastDay)

        break
      }
    // No default
    }

    getDashboardData()
  }
  function resetDates () {
    startDate.value = null
    endDate.value = null
    getDashboardData()
  }
  const money = val => `$${Number(val || 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

  // Cuentas por cobrar: lo cobrado vs lo pendiente de las ventas del período
  const chartBalanceOptions = computed(() => ({
    chart: { type: 'donut' },
    labels: ['Cobrado a clientes', 'Pendiente por cobrar'],
    colors: ['#4CAF50', '#FB8C00'],
    legend: { position: 'bottom' },
    tooltip: { y: { formatter: money } },
    responsive: [{
      breakpoint: 480,
      options: { chart: { width: 300 }, legend: { position: 'bottom' } },
    }],
  }))

  const chartBalanceSeries = computed(() => [
    kpis.value.totalPaymentsAmount || 0,
    kpis.value.totalPendingPayments || 0,
  ])

  // Cuentas por pagar: compras del período, lo pagado a proveedores y la deuda restante
  const chartBarOptions = computed(() => ({
    chart: { type: 'bar', toolbar: { show: false } },
    plotOptions: { bar: { borderRadius: 4, horizontal: false } },
    xaxis: { categories: ['Compras del período'] },
    colors: ['#1867C0', '#4CAF50', '#FF5252'],
    dataLabels: { enabled: true, formatter: money },
    tooltip: { y: { formatter: money } },
  }))

  const chartBarSeries = computed(() => [
    { name: 'Total Compras', data: [kpis.value.totalPurchasesAmount || 0] },
    { name: 'Pagado a proveedores', data: [kpis.value.totalPaymentsProviderAmount || 0] },
    { name: 'Deuda con proveedores', data: [kpis.value.totalDebt || 0] },
  ])

  const topSellingOptions = computed(() => ({
    chart: { type: 'donut' },
    labels: topSellingProducts.value.map(sale => sale.product?.name || `Producto #${sale.productId}`),
    colors: ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF'],
    legend: { position: 'bottom' },
    tooltip: { y: { formatter: val => `${val} unids.` } },
    responsive: [{
      breakpoint: 480,
      options: { chart: { width: 300 }, legend: { position: 'bottom' } },
    }],
  }))

  const topSellingSeries = computed(() => {
    return topSellingProducts.value.map(item => Number(item.totalQuantitySold) || 0)
  })
  const salesSeries = computed(() => [{
    name: 'Ventas',
    data: kpis.value.salesData || [],
  }])

  const expensesSeries = computed(() => [{
    name: 'Compras directas',
    data: kpis.value.purchasesData || [],
  }])
  const realExpensesSeries = computed(() => [{
    name: 'Gastos totales',
    data: kpis.value.realPurchasesData || [],
  }])
  // dates: etiquetas del eje X (un día por punto) para que el tooltip muestre la fecha
  const getSparklineOptions = (color = '#CFD8DC', dates = []) => ({
    chart: {
      type: 'area',
      sparkline: {
        enabled: true,
      },
    },
    labels: dates,
    stroke: {
      curve: 'smooth',
      width: 3,
    },
    fill: {
      type: 'gradient',
      gradient: {
        shadeIntensity: 1,
        opacityFrom: 0.3,
        opacityTo: 0.05,
        stops: [0, 100],
      },
    },
    colors: [color],
    tooltip: {
      theme: 'light',
      x: { show: true },
      y: { formatter: money },
      marker: { show: true },
    },
  })

  return {
    kpis,
    loading,
    getDashboardData,
    chartBalanceOptions,
    chartBalanceSeries,
    chartBarOptions,
    chartBarSeries,
    startDate,
    endDate,
    setPresetRange,
    resetDates,
    topSellingOptions,
    topSellingSeries,
    salesSeries,
    expensesSeries,
    realExpensesSeries,
    getSparklineOptions,
  }
})
