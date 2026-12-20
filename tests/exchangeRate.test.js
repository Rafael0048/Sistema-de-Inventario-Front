import assert from 'node:assert/strict'
import test from 'node:test'
import { nextTick, ref } from 'vue'

// Se simula la API de la tasa antes de cargar el composable
let requests = 0
globalThis.fetch = async () => {
  requests++
  return { json: async () => ({ promedio: 36.5 }) }
}
const { loadExchangeRate, setManualExchangeRate, rateSource, usePaymentConversion } = await import('../src/composables/useExchangeRate.js')

test('la tasa se consulta una sola vez y se reutiliza', async () => {
  await Promise.all([loadExchangeRate(), loadExchangeRate(), loadExchangeRate()])
  await loadExchangeRate()
  assert.equal(requests, 1)
})

test('usePaymentConversion sincroniza USD → Bs y Bs → USD', async () => {
  await loadExchangeRate()
  const payment = ref({ dolarValue: 0, bsValue: 0 })
  const { isUserTypingBs, formatBsOnBlur } = usePaymentConversion(payment)

  payment.value.dolarValue = 10
  await nextTick()
  assert.equal(payment.value.bsValue, '365.00')

  isUserTypingBs.value = true
  payment.value.bsValue = '73'
  await nextTick()
  assert.equal(payment.value.dolarValue, 2)

  formatBsOnBlur()
  assert.equal(isUserTypingBs.value, false)
  assert.equal(payment.value.bsValue, '73.00')
})

test('setManualExchangeRate actualiza la tasa y marca la fuente como manual', () => {
  const payment = ref({ dolarValue: 10, bsValue: 0 })
  const { dolarPrice } = usePaymentConversion(payment)
  setManualExchangeRate(50)
  assert.equal(dolarPrice.value, 50)
  assert.equal(rateSource.value, 'manual')
})
