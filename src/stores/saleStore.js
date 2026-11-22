import { defineStore } from 'pinia'
import { ref } from 'vue'
import apiCall from '../utiliy/ApiCall'
import { useAlertStore } from './alertStore'
export const useSaleStore = defineStore('sale', () => {
  const alertStore = useAlertStore()
  const url = '/ventas'
  const items = ref([])
  const itemCount = ref(0)
  let lastArgs = []
  const reload = () => getItem(...lastArgs)
  async function getItem (page, itemsPerPage, search, sortBy, annulled) {
    lastArgs = Array.from(arguments)
    try {
      const params = {
        page,
        itemsPerPage,
        search,
        sortBy,
        annulled: annulled ? true : undefined,
      }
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
      alertStore.showAlert('success', `Se ha agregado la venta ${response.data.saleId}`, 'Venta agregada correctamente')
      return response.data
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al agregar la venta')
      throw error
    }
  }
  async function editItem (item) {
    try {
      const response = await apiCall('put', `${url}/${item.saleId}`, item)
      await reload()
      alertStore.showAlert('success', `Se ha editado la venta ${response.data.saleId}`, 'Venta editada correctamente')
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al editar la venta')
      throw error
    }
  }
  async function deleteItem (item) {
    try {
      const response = await apiCall('delete', `${url}/${item.saleId}`, { userId: item.userId || 1 })
      await reload()
      alertStore.showAlert('success', `Se ha deshecho la venta ${item.saleId}`, 'Venta revertida correctamente')
      return response
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al deshacer la venta')
      throw error
    }
  }
  async function undoSale (saleId, userId = 1) {
    try {
      const response = await apiCall('post', `${url}/undo/${saleId}`, { userId })
      await reload()
      alertStore.showAlert('success', `Se ha deshecho la venta ${saleId}`, 'Venta revertida correctamente')
      return response
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al deshacer la venta')
      throw error
    }
  }
  async function getReceipt (saleId) {
    try {
      const response = await apiCall('get', `${url}/${saleId}/recibo`)
      return response.data
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al obtener el recibo')
      throw error
    }
  }
  async function addPayment (payment, saleId) {
    try {
      payment.saleId = saleId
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
      console.log(payment)
      await apiCall('put', `${url}/payment/${paymentId}`, payment)
      await reload()
      alertStore.showAlert('success', `Se ha editado el pago de ${payment.dolarValue} USD`, 'Pago editado correctamente')
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al editar el pago')
      throw error
    }
  }
  return { reload, getReceipt, items, itemCount, getItem, addItem, editItem, deleteItem, undoSale, addPayment, editPayment }
})
