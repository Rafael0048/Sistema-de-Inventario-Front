import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import apiCall from '../utiliy/ApiCall'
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
        totalPaymentsAmount: 0,
        totalDebt: 0,
        pendingProvidersCount: 0,
        lowStockLotsCount: 0,
        totalSalesAmount: 0,
        totalProfit: 0,
        totalPendingPayments: 0,
        totalPaymentsProviderAmount: 0,
        salesData: [],
        purchasesData: [],
    })
    const topSellingProducts = ref([]);


    async function getDashboardData() {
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
    const formatDate = (date) => date.toISOString().split('T')[0]
    function setPresetRange(preset) {
        const today = new Date()
        const year = today.getFullYear()
        const month = today.getMonth()

        if (preset === 'today') {
            const dateStr = formatDate(today)
            startDate.value = dateStr
            endDate.value = dateStr
        } else if (preset === 'month') {
            const firstDay = new Date(year, month, 1)
            const lastDay = new Date(year, month + 1, 0)
            startDate.value = formatDate(firstDay)
            endDate.value = formatDate(lastDay)
        } else if (preset === 'year') {
            const firstDay = new Date(year, 0, 1)
            const lastDay = new Date(year, 11, 31)
            startDate.value = formatDate(firstDay)
            endDate.value = formatDate(lastDay)
        }

        getDashboardData()
    }
function resetDates() {
        startDate.value = null
        endDate.value = null
        getDashboardData()
    }
    const chartBalanceOptions = computed(() => ({
        chart: { type: 'donut' },
        labels: ['Monto Pagado ($)', 'Deuda Pendiente ($)'],
        colors: ['#4CAF50', '#FF5252'],
        legend: { position: 'bottom' },
        responsive: [{
            breakpoint: 480,
            options: { chart: { width: 300 }, legend: { position: 'bottom' } }
        }]
    }))

    const chartBalanceSeries = computed(() => [
        kpis.value.totalPaymentsAmount || 0,
        kpis.value.totalDebt || 0
    ])

    const chartBarOptions = computed(() => ({
        chart: { type: 'bar', toolbar: { show: false } },
        plotOptions: { bar: { borderRadius: 4, horizontal: false } },
        xaxis: { categories: ['Resumen Financiero'] },
        colors: ['#1867C0', '#4CAF50', '#FF5252'],
        dataLabels: { enabled: true }
    }))

    const chartBarSeries = computed(() => [
        { name: 'Total Compras', data: [kpis.value.totalPurchasesAmount || 0] },
        { name: 'Total Abonado', data: [kpis.value.totalPaymentsAmount || 0] },
        { name: 'Deuda Acumulada', data: [kpis.value.totalDebt || 0] }
    ])
    const topSellingOptions = computed(() => ({
        chart: { type: 'donut' },
        labels: topSellingProducts.value.map(sale => {
            return sale.product.name
        }),
        colors: ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF'],
        legend: { position: 'bottom' },
        responsive: [{
            breakpoint: 480,
            options: { chart: { width: 300 }, legend: { position: 'bottom' } },
            tooltip: {
        
    }
        }],
    y: {
            formatter: (val) => `${val} unids.` 
        } }))
        

const topSellingSeries = computed(() => {
    return topSellingProducts.value.map(item => Number(item.totalQuantitySold) || 0)
})
const salesSeries = computed(() => [{
    name: 'Ventas',
    data: kpis.value.salesData || []
}])

const expensesSeries = computed(() => [{
    name: 'Compras',
    data: kpis.value.purchasesData || []
}])
const getSparklineOptions = (color = '#CFD8DC') => ({
    chart: {
        type: 'area', 
        sparkline: {
            enabled: true 
        }
    },
    stroke: {
        curve: 'smooth',
        width: 3
    },
    fill: {
        type: 'gradient',
        gradient: {
            shadeIntensity: 1,
            opacityFrom: 0.3,
            opacityTo: 0.05,
            stops: [0, 100]
        }
    },
    colors: [color], 
    tooltip: {
        theme: 'light',
        x: { show: true },
        marker: { show: true }
    }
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
        getSparklineOptions
    }
})