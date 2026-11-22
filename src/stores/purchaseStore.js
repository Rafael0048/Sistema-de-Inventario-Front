import { defineStore } from 'pinia'
import { ref } from 'vue'
import apiCall from '../utiliy/ApiCall'
import { useAlertStore } from './alertStore'
export const usePurchaseStore = defineStore('purchase', () => {
  const alertStore = useAlertStore()
  const url = '/compras'
  const items = ref([])
  const itemCount = ref(0)
  let lastArgs = []
  const reload = () => getItem(...lastArgs)
  async function getItem (father, page, itemsPerPage, filters, sortBy) {
    lastArgs = Array.from(arguments)
    try {
      const params = {
        page,
        itemsPerPage,
        product: filters ? filters.product : null,
        provider: filters ? filters.provider : null,
        providerId: null,
        annulled: filters?.annulled ? true : undefined,
        sortBy,
      }
      father ? params.providerId = father.providerId : null
      const response = await apiCall('get', url, params)

      const itemsRows = response.data.rows
      itemCount.value = response.data.count
      items.value = itemsRows
    } catch (error) {
      console.log(error)
      alertStore.showAlert('error', error.message, 'Fallo al cargar las ventas')
    }
  }
  async function addItem (item) {
    try {
      const response = await apiCall('post', url, item)
      await reload()
      alertStore.showAlert('success', `Se ha agregado la compra ${response.data.purchaseId}`, 'Compra agregada correctamente')
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al agregar la compra')
      throw error
    }
  }
  async function editItem (item) {
    try {
      const response = await apiCall('put', `${url}/${item.purchaseId}`, item)
      await reload()
      alertStore.showAlert('success', `Se ha editado la compra ${response.data.purchaseId}`, 'Compra editada correctamente')
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al editar la compra')
      throw error
    }
  }
  async function deleteItem (item) {
    try {
      const response = await apiCall('delete', `${url}/${item.purchaseId}`, { userId: item.userId || 1 })
      await reload()
      const message = response.data.partial
        ? `La compra ${item.purchaseId} fue anulada. Algunas unidades ya habían sido consumidas y no pudieron retirarse del inventario.`
        : `Se ha deshecho la compra ${item.purchaseId}`
      alertStore.showAlert(response.data.partial ? 'warning' : 'success', message, 'Compra revertida')
      return response
    } catch (error) {
      console.log(error)
      alertStore.showAlert('error', error.message, 'Fallo al deshacer la compra')
      throw error
    }
  }
  async function undoPurchase (purchaseId, userId = 1) {
    try {
      const response = await apiCall('post', `${url}/undo/${purchaseId}`, { userId })
      await reload()
      const message = response.data.partial
        ? `La compra ${purchaseId} fue anulada. Algunas unidades ya habían sido consumidas y no pudieron retirarse del inventario.`
        : `Se ha deshecho la compra ${purchaseId}`
      alertStore.showAlert(response.data.partial ? 'warning' : 'success', message, 'Compra revertida')
      return response
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al deshacer la compra')
      throw error
    }
  }
  async function addPayment (payment, purchase) {
    try {
      payment.purchaseId = purchase.purchaseId
      payment.providerId = purchase.providerId
      await apiCall('post', `${url}/payment`, payment)
      await reload()
      alertStore.showAlert('success', `Se ha agregado el pago de ${payment.dolarValue} USD`, 'Pago agregado correctamente')
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al agregar el pago')
      throw error
    }
  }
  async function editPayment (paymentId, payment) {
    try {
      await apiCall('put', `${url}/payment/${paymentId}`, payment)
      await reload()
      alertStore.showAlert('success', `Se ha editado el pago de ${payment.dolarValue} USD`, 'Pago editado correctamente')
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al editar el pago')
      throw error
    }
  }
  return { reload, items, itemCount, getItem, addItem, editItem, deleteItem, undoPurchase, addPayment, editPayment }
})
