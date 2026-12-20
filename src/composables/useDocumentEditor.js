import { ref, watch } from 'vue'

// Lógica común del diálogo de edición de ventas y compras.
//
// form: ref del formulario con una lista `items` ({ productId, name, quantity, price })
// defaultPrice(product): precio que se propone al agregar un producto nuevo
export function useDocumentEditor (form, { defaultPrice }) {
  // Producto elegido en el buscador del diálogo; al elegirlo se agrega a la lista
  const editProduct = ref(null)

  const editTotal = () => form.value.items.reduce(
    (total, item) => total + Number(item.quantity || 0) * Number(item.price || 0), 0,
  )

  const addEditProduct = () => {
    const product = editProduct.value
    if (!product) {
      return
    }
    const existing = form.value.items.find(item => item.productId === product.productId)
    if (existing) {
      existing.quantity += 1
    } else {
      form.value.items.push({
        productId: product.productId,
        name: product.name,
        quantity: 1,
        price: Number(defaultPrice(product)) || 0,
        applyExpenses: true,
      })
    }
    editProduct.value = null
  }

  const removeEditProduct = index => form.value.items.splice(index, 1)

  watch(editProduct, addEditProduct)

  return { editProduct, editTotal, addEditProduct, removeEditProduct }
}

// Agrupa por producto los movimientos de una venta o compra (un producto puede
// salir de varios lotes) y deduce el precio unitario de su subtotal.
export function groupMovementItems (movements = []) {
  const grouped = new Map()
  for (const movement of movements) {
    const quantity = Number(movement.quantity || 0)
    const price = movement.unitPrice !== undefined && movement.unitPrice !== null
      ? Number(movement.unitPrice)
      : (quantity > 0 ? Number(movement.subTotal || 0) / quantity : 0)
    const applyExpenses = movement.applyExpenses !== false
    const current = grouped.get(movement.productId)
    if (current) {
      current.quantity += quantity
      current.price = price || current.price
      if (movement.applyExpenses !== undefined) {
        current.applyExpenses = (current.applyExpenses ?? false) || applyExpenses
      }
    } else {
      grouped.set(movement.productId, {
        productId: movement.productId,
        name: movement.product?.name || `Producto #${movement.productId}`,
        quantity,
        price,
        ...(movement.applyExpenses === undefined ? {} : { applyExpenses }),
      })
    }
  }
  return [...grouped.values()]
}

// Confirmación antes de deshacer (anular) una venta o compra.
// undo(target) hace la petición; onDone() se ejecuta solo si salió bien.
export function useConfirmUndo (undo, onDone = () => {}) {
  const undoTarget = ref(null)
  const undoLoading = ref(false)

  const askUndo = target => {
    if (target) {
      undoTarget.value = target
    }
  }

  const confirmUndo = async () => {
    undoLoading.value = true
    try {
      await undo(undoTarget.value)
      undoTarget.value = null
      onDone()
    } catch {
      // El store ya mostró el motivo; el diálogo queda abierto
    } finally {
      undoLoading.value = false
    }
  }

  return { undoTarget, undoLoading, askUndo, confirmUndo }
}
