import { ref, watch } from 'vue'

// Tasa oficial Bs/USD. Se consulta una sola vez y se reutiliza durante 10 minutos
// en todas las pantallas (antes cada pantalla hacía su propia petición).
const RATE_URL = 'https://ve.dolarapi.com/v1/dolares/oficial'
const CACHE_MS = 10 * 60 * 1000
const STORAGE_KEY = 'lastExchangeRate'

const dolarPrice = ref(0)
export const rateSource = ref('none')
let fetchedAt = 0
let pending = null

function readCachedRate () {
  if (typeof localStorage === 'undefined') {
    return 0
  }
  const saved = Number(localStorage.getItem(STORAGE_KEY))
  return Number.isFinite(saved) && saved > 0 ? saved : 0
}

function writeCachedRate (value) {
  if (typeof localStorage === 'undefined') {
    return
  }
  if (Number.isFinite(value) && value > 0) {
    localStorage.setItem(STORAGE_KEY, String(value))
  }
}

export function setManualExchangeRate (value) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return dolarPrice.value
  }
  dolarPrice.value = numeric
  fetchedAt = Date.now()
  rateSource.value = 'manual'
  writeCachedRate(numeric)
  return dolarPrice.value
}

export function loadExchangeRate () {
  if (dolarPrice.value > 0 && Date.now() - fetchedAt < CACHE_MS) {
    return Promise.resolve(dolarPrice.value)
  }
  if (!pending) {
    pending = fetch(RATE_URL)
      .then(response => response.json())
      .then(data => {
        const rate = Number(data.promedio) || 0
        if (rate > 0) {
          dolarPrice.value = rate
          fetchedAt = Date.now()
          rateSource.value = 'api'
          writeCachedRate(rate)
        }
        return dolarPrice.value
      })
      .catch(error => {
        console.error('Error al obtener el precio del dólar:', error)
        if (dolarPrice.value === 0) {
          const cached = readCachedRate()
          if (cached > 0) {
            dolarPrice.value = cached
            rateSource.value = 'cache'
          }
        }
        return dolarPrice.value
      })
      .finally(() => {
        pending = null
      })
  }
  return pending
}

export function useExchangeRate () {
  loadExchangeRate()
  return { dolarPrice, rateSource, setManualExchangeRate }
}

// Mantiene sincronizados los montos en USD y en Bs de un objeto de pago (ref con dolarValue y bsValue).
// Mientras el usuario escribe en Bs se calcula el USD; en cualquier otro caso, Bs a partir del USD.
export function usePaymentConversion (payment) {
  const isUserTypingBs = ref(false)
  const toBs = usd => ((Number.parseFloat(usd) || 0) * dolarPrice.value).toFixed(2)

  watch(() => payment.value.dolarValue, usd => {
    if (isUserTypingBs.value) {
      return
    }
    payment.value.bsValue = toBs(usd)
  })

  watch(() => payment.value.bsValue, bs => {
    if (!isUserTypingBs.value) {
      return
    }
    const value = Number.parseFloat(bs) || 0
    payment.value.dolarValue = dolarPrice.value > 0 ? Number.parseFloat((value / dolarPrice.value).toFixed(2)) : 0
  })

  // Si la tasa llega después de cargar el monto, se recalcula el equivalente en Bs
  watch(dolarPrice, () => {
    if (!isUserTypingBs.value) {
      payment.value.bsValue = toBs(payment.value.dolarValue)
    }
  })

  const formatBsOnBlur = () => {
    isUserTypingBs.value = false
    payment.value.bsValue = (Number.parseFloat(payment.value.bsValue) || 0).toFixed(2)
  }

  return { ...useExchangeRate(), isUserTypingBs, formatBsOnBlur }
}
