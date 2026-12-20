import assert from 'node:assert/strict'
import test from 'node:test'
import { nextTick, ref } from 'vue'
import { groupMovementItems, useConfirmUndo, useDocumentEditor } from '../src/composables/useDocumentEditor.js'
import { localDate } from '../src/utiliy/dates.js'
import { escapeHtml, formatDate, formatMoney } from '../src/utiliy/format.js'
import { isForeignFxMethod, isForeignMethod, isVesMethod } from '../src/utiliy/paymentMethods.js'
import { calculatePurchaseAllocation, expensesTotal } from '../src/utiliy/purchaseExpenses.js'

test('localDate usa la fecha local, no UTC', () => {
  // 22/11/2026 a las 23:30 hora local: con toISOString() en UTC-4 daba el 23
  assert.equal(localDate(new Date(2026, 10, 22, 23, 30)), '2026-11-22')
  assert.equal(localDate(new Date(2026, 0, 5)), '2026-01-05')
})

test('formatos de dinero y fecha', () => {
  assert.equal(formatMoney(1378), '$1.378,00')
  assert.equal(formatMoney(null), '—')
  assert.equal(formatMoney(36.5, 'Bs. '), 'Bs. 36,50')
  assert.equal(formatDate('2026-09-10'), '10/09/2026')
  assert.equal(formatDate('2026-09-10T00:00:00.000Z'), '10/09/2026', 'sin desplazamiento por zona horaria')
})

test('escapeHtml neutraliza HTML en recibos e impresiones', () => {
  assert.equal(escapeHtml('<img src=x onerror="alert(1)">'), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;')
  assert.equal(escapeHtml(null), '')
})

test('groupMovementItems agrupa por producto y deduce el precio unitario', () => {
  const items = groupMovementItems([
    { productId: 1, quantity: 3, subTotal: 30, product: { name: 'Bloque' } },
    { productId: 1, quantity: 2, subTotal: 20, product: { name: 'Bloque' } },
    { productId: 2, quantity: 1, subTotal: 7.5 },
  ])
  assert.deepEqual(items, [
    { productId: 1, name: 'Bloque', quantity: 5, price: 10 },
    { productId: 2, name: 'Producto #2', quantity: 1, price: 7.5 },
  ])
})

test('useDocumentEditor agrega productos con su precio por defecto y calcula el total', async () => {
  const form = ref({ items: [] })
  const { editProduct, editTotal, removeEditProduct } = useDocumentEditor(form, { defaultPrice: p => p.price })

  editProduct.value = { productId: 1, name: 'Bloque', price: 15 }
  await nextTick()
  editProduct.value = { productId: 1, name: 'Bloque', price: 15 }
  await nextTick()
  editProduct.value = { productId: 2, name: 'Teja', price: 'no es número' }
  await nextTick()

  assert.deepEqual(form.value.items.map(i => [i.productId, i.quantity, i.price]), [[1, 2, 15], [2, 1, 0]])
  assert.equal(editTotal(), 30)
  assert.equal(editProduct.value, null, 'el buscador se limpia tras agregar')
  removeEditProduct(0)
  assert.equal(editTotal(), 0)
})

test('useConfirmUndo solo cierra si la anulación sale bien', async () => {
  let done = 0
  const failing = useConfirmUndo(async () => {
    throw new Error('409')
  }, () => done++)
  failing.askUndo({ saleId: 1 })
  await failing.confirmUndo()
  assert.deepEqual(failing.undoTarget.value, { saleId: 1 }, 'el diálogo sigue abierto')
  assert.equal(done, 0)

  const ok = useConfirmUndo(async () => {}, () => done++)
  ok.askUndo({ saleId: 2 })
  await ok.confirmUndo()
  assert.equal(ok.undoTarget.value, null)
  assert.equal(done, 1)
  assert.equal(ok.undoLoading.value, false)
})

test('paymentMethods clasifica correctamente métodos en VES, USD y divisas/cripto', () => {
  assert.equal(isVesMethod('Pago móvil'), true)
  assert.equal(isVesMethod('Zelle'), false)
  assert.equal(isForeignMethod('Zelle'), true)
  assert.equal(isForeignMethod('Criptoactivo'), true)
  assert.equal(isForeignMethod('Efectivo Bs'), false)
  assert.equal(isForeignFxMethod('Efectivo EUR'), true)
  assert.equal(isForeignFxMethod('Efectivo USD'), false)
})

test('calculatePurchaseAllocation divide gastos varios entre las unidades seleccionadas', () => {
  const expenses = [
    { description: 'Peaje San Antonio', amount: 100 },
    { description: 'Descarga del camión', amount: 60 },
  ]
  assert.equal(expensesTotal(expenses), 160)

  const result = calculatePurchaseAllocation([
    { productId: 1, name: 'Cemento', quantity: 100, price: 10, applyExpenses: true },
    { productId: 2, name: 'Teja', quantity: 20, price: 5, applyExpenses: false },
  ], expenses)

  assert.equal(result.totalPurchase, 1100)
  assert.equal(result.expensesTotal, 160)
  assert.equal(result.totalRealCost, 1260)
  assert.equal(result.eligibleUnits, 100)
  assert.equal(result.unitExpense, 1.6)
  assert.equal(result.hasExpenseMismatch, false)
  assert.equal(result.items[0].realUnitPrice, 11.6)
  assert.equal(result.items[1].realUnitPrice, 5)

  const mismatch = calculatePurchaseAllocation([
    { productId: 1, name: 'Cemento', quantity: 10, price: 10, applyExpenses: false },
  ], expenses)
  assert.equal(mismatch.hasExpenseMismatch, true)
})
