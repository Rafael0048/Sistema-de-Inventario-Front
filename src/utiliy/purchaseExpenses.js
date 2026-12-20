// Cálculo en cliente del prorrateo de gastos varios por unidad comprada.
// Usa la misma fórmula que InventarioAPI/utils/purchaseExpenses.js.

export const roundMoney = value => Math.round(Number(value || 0) * 100) / 100

export function expensesTotal (expenses = []) {
  return roundMoney(
    (expenses || []).reduce((sum, expense) => sum + Math.max(0, Number(expense?.amount) || 0), 0),
  )
}

export function calculatePurchaseAllocation (items = [], expenses = []) {
  const safeItems = items || []
  const totalPurchase = roundMoney(
    safeItems.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.price) || 0), 0),
  )
  const totalExpenses = expensesTotal(expenses)
  const eligibleUnits = safeItems.reduce(
    (sum, item) => sum + (item.applyExpenses === false ? 0 : Math.max(0, Number(item.quantity) || 0)),
    0,
  )
  const hasExpenseMismatch = totalExpenses > 0 && eligibleUnits <= 0
  const unitExpense = totalExpenses > 0 && eligibleUnits > 0
    ? roundMoney(totalExpenses / eligibleUnits)
    : 0

  const allocatedItems = safeItems.map(item => {
    const unitPrice = roundMoney(item.price)
    const quantity = Math.max(0, Number(item.quantity) || 0)
    const applyExpenses = item.applyExpenses !== false
    const expensePerUnit = totalExpenses > 0 && applyExpenses ? unitExpense : 0
    const realUnitPrice = roundMoney(unitPrice + expensePerUnit)
    return {
      ...item,
      unitPrice,
      applyExpenses,
      expensePerUnit,
      realUnitPrice,
      subTotal: roundMoney(quantity * unitPrice),
      realSubTotal: roundMoney(quantity * realUnitPrice),
    }
  })

  return {
    totalPurchase,
    expensesTotal: totalExpenses,
    totalRealCost: roundMoney(totalPurchase + totalExpenses),
    eligibleUnits,
    unitExpense,
    hasExpenseMismatch,
    items: allocatedItems,
  }
}
