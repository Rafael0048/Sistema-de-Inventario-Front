import { defineStore } from 'pinia'
import { ref } from 'vue'
import apiCall from '../utiliy/ApiCall'
import { useAlertStore } from './alertStore'

export const useExpenseGroupStore = defineStore('expenseGroup', () => {
  const alertStore = useAlertStore()
  const url = '/gastos'
  const items = ref([])
  const itemCount = ref(0)
  let lastArgs = [1, -1, null]

  const reload = () => getItem(...lastArgs)

  async function getItem (page = 1, itemsPerPage = -1, search = null) {
    lastArgs = [page, itemsPerPage, search]
    try {
      const response = await apiCall('get', url, {
        page,
        itemsPerPage,
        search: search || undefined,
      })
      items.value = response.data.rows || []
      itemCount.value = response.data.count ?? items.value.length
      return response.data
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al cargar los grupos de gastos')
      throw error
    }
  }

  async function addItem (group) {
    try {
      const response = await apiCall('post', url, group)
      await reload()
      const name = group?.name || response.data?.name
      alertStore.showAlert(
        'success',
        name ? `Se ha guardado el grupo "${name}"` : 'Se ha guardado el grupo correctamente',
        'Grupo de gastos creado',
      )
      return response.data
    } catch (error) {
      alertStore.showAlert('error', error?.message, 'Fallo al crear el grupo de gastos')
      throw error
    }
  }

  async function editItem (group) {
    try {
      const response = await apiCall('put', `${url}/${group.expenseGroupId}`, group)
      await reload()
      const name = group?.name || response.data?.name
      alertStore.showAlert(
        'success',
        name ? `Se ha actualizado el grupo "${name}"` : 'Se ha actualizado el grupo correctamente',
        'Grupo de gastos actualizado',
      )
      return response.data
    } catch (error) {
      alertStore.showAlert('error', error?.message, 'Fallo al actualizar el grupo de gastos')
      throw error
    }
  }

  async function deleteItem (group) {
    try {
      await apiCall('delete', `${url}/${group.expenseGroupId}`)
      await reload()
      const name = group?.name
      alertStore.showAlert(
        'success',
        name ? `Se ha eliminado el grupo "${name}"` : 'Se ha eliminado el grupo correctamente',
        'Grupo de gastos eliminado',
      )
    } catch (error) {
      alertStore.showAlert('error', error?.message, 'Fallo al eliminar el grupo de gastos')
      throw error
    }
  }

  return { items, itemCount, reload, getItem, addItem, editItem, deleteItem }
})
