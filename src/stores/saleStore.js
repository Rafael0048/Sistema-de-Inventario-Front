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
      alertStore.showAlert('error', error?.message, 'Fallo al cargar las ventas')
    }
  }
  async function addItem (item) {
    try {
      const response = await apiCall('post', url, item)
      if (lastArgs.length > 0) {
        await reload()
      }
      const saleId = response.data?.saleId
      alertStore.showAlert(
        'success',
        saleId ? `Se ha agregado la venta #${saleId}` : 'Se ha agregado la venta correctamente',
        'Venta agregada correctamente',
      )
      return response.data
    } catch (error) {
      alertStore.showAlert('error', error?.message, 'Fallo al agregar la venta')
      throw error
    }
  }
  async function editItem (item) {
    try {
      const response = await apiCall('put', `${url}/${item.saleId}`, item)
      await reload()
      const saleId = response.data?.saleId ?? item?.saleId
      alertStore.showAlert(
        'success',
        saleId ? `Se ha editado la venta #${saleId}` : 'Se ha editado la venta correctamente',
        'Venta editada correctamente',
      )
    } catch (error) {
      alertStore.showAlert('error', error?.message, 'Fallo al editar la venta')
      throw error
    }
  }
  async function deleteItem (item) {
    try {
      const response = await apiCall('delete', `${url}/${item.saleId}`)
      await reload()
      const saleId = item?.saleId ?? response.data?.saleId
      alertStore.showAlert(
        'success',
        saleId ? `Se ha deshecho la venta #${saleId}` : 'Se ha deshecho la venta correctamente',
        'Venta revertida correctamente',
      )
      return response
    } catch (error) {
      alertStore.showAlert('error', error?.message, 'Fallo al deshacer la venta')
      throw error
    }
  }
  async function undoSale (saleId) {
    try {
      const response = await apiCall('post', `${url}/undo/${saleId}`)
      await reload()
      const id = saleId ?? response.data?.saleId
      alertStore.showAlert(
        'success',
        id ? `Se ha deshecho la venta #${id}` : 'Se ha deshecho la venta correctamente',
        'Venta revertida correctamente',
      )
      return response
    } catch (error) {
      alertStore.showAlert('error', error?.message, 'Fallo al deshacer la venta')
      throw error
    }
  }
  async function getReceipt (saleId) {
    try {
      const response = await apiCall('get', `${url}/${saleId}/recibo`)
      return response.data
    } catch (error) {
      alertStore.showAlert('error', error?.message, 'Fallo al obtener el recibo')
      throw error
    }
  }
  async function addPayment (payment, saleId) {
    try {
      payment.saleId = saleId
      const response = await apiCall('post', `${url}/payment`, payment)
      await reload()
      const amount = payment?.dolarValue ?? response.data?.dolarValue
      const hasAmount = amount !== undefined && amount !== null && amount !== ''
      alertStore.showAlert(
        'success',
        hasAmount ? `Se ha agregado el pago de ${amount} USD` : 'Se ha agregado el pago correctamente',
        'Pago agregado correctamente',
      )
    } catch (error) {
      alertStore.showAlert('error', error?.message, 'Fallo al agregar el pago')
      throw error
    }
  }
  async function editPayment (paymentId, payment) {
    try {
      console.log(payment)
      const response = await apiCall('put', `${url}/payment/${paymentId}`, payment)
      await reload()
      const amount = payment?.dolarValue ?? response.data?.dolarValue
      const hasAmount = amount !== undefined && amount !== null && amount !== ''
      alertStore.showAlert(
        'success',
        hasAmount ? `Se ha editado el pago de ${amount} USD` : 'Se ha editado el pago correctamente',
        'Pago editado correctamente',
      )
    } catch (error) {
      alertStore.showAlert('error', error?.message, 'Fallo al editar el pago')
      throw error
    }
  }
  return { reload, getReceipt, items, itemCount, getItem, addItem, editItem, deleteItem, undoSale, addPayment, editPayment }
})
