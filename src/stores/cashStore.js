import { defineStore } from 'pinia'
import { ref } from 'vue'
import apiCall from '../utiliy/ApiCall'
import { useAlertStore } from './alertStore'

export const OPERATING_EXPENSE_CATEGORIES = [
  'Alquiler',
  'Nómina',
  'Servicios',
  'Transporte / Combustible',
  'Mantenimiento',
  'Impuestos',
  'Otros',
]

export const useCashStore = defineStore('cash', () => {
  const alertStore = useAlertStore()
  const url = '/caja'

  const activeSession = ref(null)
  const activeSummary = ref(null)
  const activeMovements = ref([])

  const sessions = ref([])
  const sessionsCount = ref(0)

  const expenses = ref([])
  const expensesCount = ref(0)
  const expensesTotals = ref({ totalUsd: 0, totalBs: 0 })
  const loading = ref(false)

  let lastExpenseArgs = [1, 10, {}]

  async function getActiveSession () {
    loading.value = true
    try {
      const response = await apiCall('get', `${url}/activa`)
      activeSession.value = response.data.session || null
      activeSummary.value = response.data.summary || null
      activeMovements.value = response.data.movements || []
      return response.data
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al consultar la caja')
      throw error
    } finally {
      loading.value = false
    }
  }

  async function openSession (payload) {
    try {
      const response = await apiCall('post', `${url}/abrir`, payload)
      activeSession.value = response.data.session || null
      activeSummary.value = response.data.summary || null
      activeMovements.value = response.data.movements || []
      alertStore.showAlert('success', 'La caja ha sido abierta correctamente', 'Caja abierta')
      return response.data
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al abrir caja')
      throw error
    }
  }

  async function closeSession (sessionId, payload) {
    try {
      const response = await apiCall('post', `${url}/${sessionId}/cerrar`, payload)
      activeSession.value = null
      activeSummary.value = null
      activeMovements.value = []
      alertStore.showAlert(
        'success',
        sessionId ? `Cierre de caja #${sessionId} registrado` : 'Cierre de caja registrado',
        'Caja cerrada',
      )
      return response.data
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al cerrar caja')
      throw error
    }
  }

  async function getSessions (page = 1, itemsPerPage = 10) {
    try {
      const response = await apiCall('get', `${url}/sesiones`, { page, itemsPerPage })
      sessions.value = response.data.rows || []
      sessionsCount.value = response.data.count ?? 0
      return response.data
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al cargar historial de cierres')
      throw error
    }
  }

  async function addMovement (payload) {
    try {
      const response = await apiCall('post', `${url}/movimientos`, payload)
      await getActiveSession()
      alertStore.showAlert(
        'success',
        `${payload.type === 'INGRESO' ? 'Ingreso' : 'Retiro'} registrado en caja`,
        'Movimiento registrado',
      )
      return response.data
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al registrar movimiento')
      throw error
    }
  }

  async function getOperatingExpenses (page = 1, itemsPerPage = 10, filters = {}) {
    lastExpenseArgs = [page, itemsPerPage, filters]
    try {
      const response = await apiCall('get', `${url}/gastos-operativos`, {
        page,
        itemsPerPage,
        startDate: filters.startDate || undefined,
        endDate: filters.endDate || undefined,
        category: filters.category || undefined,
        search: filters.search || undefined,
      })
      expenses.value = response.data.rows || []
      expensesCount.value = response.data.count ?? 0
      expensesTotals.value = response.data.totals || { totalUsd: 0, totalBs: 0 }
      return response.data
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al cargar gastos operativos')
      throw error
    }
  }

  const reloadExpenses = () => getOperatingExpenses(...lastExpenseArgs)

  async function addOperatingExpense (payload) {
    try {
      const response = await apiCall('post', `${url}/gastos-operativos`, payload)
      await reloadExpenses()
      if (activeSession.value) {
        await getActiveSession()
      }
      alertStore.showAlert('success', 'Gasto operativo registrado correctamente', 'Gasto registrado')
      return response.data
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al registrar gasto operativo')
      throw error
    }
  }

  async function editOperatingExpense (payload) {
    try {
      const response = await apiCall('put', `${url}/gastos-operativos/${payload.expenseId}`, payload)
      await reloadExpenses()
      if (activeSession.value) {
        await getActiveSession()
      }
      alertStore.showAlert('success', 'Gasto operativo actualizado correctamente', 'Gasto actualizado')
      return response.data
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al actualizar gasto operativo')
      throw error
    }
  }

  async function deleteOperatingExpense (expense) {
    try {
      await apiCall('delete', `${url}/gastos-operativos/${expense.expenseId}`)
      await reloadExpenses()
      if (activeSession.value) {
        await getActiveSession()
      }
      alertStore.showAlert('success', 'Gasto operativo eliminado correctamente', 'Gasto eliminado')
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al eliminar gasto operativo')
      throw error
    }
  }

  return {
    activeSession,
    activeSummary,
    activeMovements,
    sessions,
    sessionsCount,
    expenses,
    expensesCount,
    expensesTotals,
    loading,
    getActiveSession,
    openSession,
    closeSession,
    getSessions,
    addMovement,
    getOperatingExpenses,
    addOperatingExpense,
    editOperatingExpense,
    deleteOperatingExpense,
  }
})
