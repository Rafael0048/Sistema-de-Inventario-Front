import { defineStore } from 'pinia'
import { ref } from 'vue'
export const useAlertStore = defineStore('alert', () => {
  const alertStatus = ref({
    alertType: '',
    text: '',
    title: '',
    openAlert: false,

  })
  function showAlert (alertType, text, title) {
    const safeType = alertType || 'info'
    const safeText = (text === undefined || text === null || String(text).trim() === '')
      ? (safeType === 'error' ? 'Ocurrió un error inesperado' : 'Operación completada')
      : String(text)
    const safeTitle = (title === undefined || title === null || String(title).trim() === '')
      ? (safeType === 'error' ? 'Error' : 'Notificación')
      : String(title)
    alertStatus.value = {
      alertType: safeType,
      text: safeText,
      title: safeTitle,
      openAlert: true,
    }
  }

  return { alertStatus, showAlert }
})
