import { defineStore } from 'pinia'
import { ref } from 'vue'
import apiCall from '../utiliy/ApiCall'
import { useAlertStore } from './alertStore'
export const useProviderStore = defineStore('provider', () => {
  const alertStore = useAlertStore()
  const url = '/proveedores'
  const items = ref([])
  const itemCount = ref(0)
  let lastArgs = []
  const reload = () => getItem(...lastArgs)
  async function getItem (page, itemsPerPage, search, sortBy) {
    lastArgs = Array.from(arguments)
    try {
      const params = {
        page,
        itemsPerPage,
        search,
        sortBy,
      }
      const response = await apiCall('get', url, params)

      items.value = response.data.rows
      for (const item of items.value) {
        if (item.purchases) {
          const tieneDeuda = item.purchases.some(purchase => {
            return purchase.status === 'Pendiente' || purchase.status === 'Parcial'
          })

          item.debt = tieneDeuda
        }
      }
      itemCount.value = response.data.count
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al obtener los proveedores')
    }
  }
  async function addItem (item) {
    try {
      await apiCall('post', url, item)
      await reload()
      alertStore.showAlert('success', `Se ha agregado al proveedor ${item.name}`, 'Proveedor agregado correctamente')
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al agregar el proveedor')
      throw error
    }
  }
  async function editItem (item) {
    try {
      await apiCall('put', `${url}/${item.providerId}`, item)
      await reload()
      alertStore.showAlert('success', `Se ha editado al proveedor ${item.name}`, 'Proveedor editado correctamente')
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al editar el proveedor')
      throw error
    }
  }
  async function deleteItem (item) {
    try {
      await apiCall('delete', `${url}/${item.providerId}`)
      await reload()
      alertStore.showAlert('success', `Se ha eliminado al proveedor ${item.name}`, 'Proveedor eliminado correctamente')
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al eliminar el proveedor')
      throw error
    }
  }

  return { reload, items, itemCount, getItem, addItem, editItem, deleteItem }
})
