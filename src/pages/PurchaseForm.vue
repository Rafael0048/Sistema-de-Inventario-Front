<script setup>
  import { computed, onMounted, ref, watch } from 'vue'
  import AddModal from '@/components/AddModal.vue'
  import ExpenseGroupDialog from '@/components/ExpenseGroupDialog.vue'
  import { usePaymentConversion } from '../composables/useExchangeRate'
  import { useAlertStore } from '../stores/alertStore'
  import { useExpenseGroupStore } from '../stores/expenseGroupStore'
  import { useProductStore } from '../stores/productStore'
  import { useProviderStore } from '../stores/providerStore'
  import { usePurchaseStore } from '../stores/purchaseStore'
  import { localDate } from '../utiliy/dates'
  import { formatMoney } from '../utiliy/format'
  import { PAYMENT_METHODS } from '../utiliy/paymentMethods'
  import { calculatePurchaseAllocation } from '../utiliy/purchaseExpenses'

  const alertStore = useAlertStore()
  const expenseGroupStore = useExpenseGroupStore()
  const productStore = useProductStore()
  const providerStore = useProviderStore()
  const purchaseStore = usePurchaseStore()

  const loading = ref(false)
  const selectedProvider = ref(null)
  const selectedProductInput = ref(null)
  const selectedExpenseGroup = ref(null)
  const purchaseExpenses = ref([])
  const expenseDialogOpen = ref(false)

  const supplierFiscal = ref({
    supplierInvoiceNumber: '',
    supplierControlNumber: '',
    supplierInvoiceDate: '',
    taxableBase: '',
    taxAmount: 0,
    deductibleTaxAmount: 0,
    nonDeductibleTaxAmount: 0,
  })

  const payment = ref({
    dolarValue: 0,
    bsValue: 0,
    method: '',
    status: '',
  })
  // Tasa del dólar y sincronización USD ↔ Bs
  const { dolarPrice, isUserTypingBs, formatBsOnBlur } = usePaymentConversion(payment)

  const cartItems = ref([])
  const payMethods = PAYMENT_METHODS
  const statusOptions = ['Pendiente', 'Confirmado']

  onMounted(async () => {
    // itemsPerPage = -1: todos los productos, proveedores y grupos de gastos
    await Promise.all([
      productStore.getItem(1, -1, null, null),
      providerStore.getItem(1, -1),
      expenseGroupStore.getItem(1, -1),
    ])
  })

  function onSelectExpenseGroup (group) {
    selectedExpenseGroup.value = group || null
    if (!group) {
      purchaseExpenses.value = []
      return
    }
    purchaseExpenses.value = (group.items || []).map(item => ({
      description: item.description,
      amount: Number(item.amount) || 0,
    }))
  }

  function onExpenseGroupSaved (createdGroup) {
    if (!createdGroup) return
    onSelectExpenseGroup(createdGroup)
  }

  function addCustomExpenseRow () {
    purchaseExpenses.value.push({ description: '', amount: 0 })
  }

  function removeExpenseRow (index) {
    purchaseExpenses.value.splice(index, 1)
    if (purchaseExpenses.value.length === 0) {
      selectedExpenseGroup.value = null
    }
  }

  function addProductToCart (product) {
    if (!product) return

    const existingItem = cartItems.value.find(item => item.productId === product.productId)

    if (existingItem) {
      existingItem.quantity += 1
    } else {
      // Costo de referencia: último costo base del proveedor (sin duplicar gastos)
      const initialPrice = Number(product.lastBaseCost ?? product.lastCost) || 0
      cartItems.value.push({
        productId: product.productId,
        name: product.name,
        quantity: 1,
        totalQuantity: product.quantity, // Referencia de stock actual
        price: initialPrice,
        applyExpenses: true,
      })
    }

    selectedProductInput.value = null
  }

  function removeItem (index) {
    cartItems.value.splice(index, 1)
  }

  const allocation = computed(() => calculatePurchaseAllocation(cartItems.value, purchaseExpenses.value))
  const totalPurchase = computed(() => allocation.value.totalPurchase)

  const hasInvalidExpenseRow = computed(() =>
    purchaseExpenses.value.some(expense =>
      !String(expense.description || '').trim()
      || expense.amount === ''
      || expense.amount === null
      || !Number.isFinite(Number(expense.amount))
      || Number(expense.amount) < 0,
    ),
  )

  // El monto pagado al proveedor arranca igual al total de mercancía (sin gastos externos)
  watch(totalPurchase, newTotal => {
    payment.value.dolarValue = newTotal
  }, { immediate: true })

  async function handleSubmit () {
    if (!selectedProvider.value) return alertStore.showAlert('warning', 'Selecciona un proveedor', 'Datos incompletos')
    if (cartItems.value.length === 0) return alertStore.showAlert('warning', 'Agrega al menos un producto', 'Datos incompletos')
    if (hasInvalidExpenseRow.value) return alertStore.showAlert('warning', 'Completa la descripción y monto válido de todos los gastos varios', 'Gastos incompletos')
    if (allocation.value.hasExpenseMismatch) return alertStore.showAlert('warning', 'Marca al menos un producto para aplicar los gastos varios', 'Datos incompletos')

    loading.value = true

    const normalizedExpenses = purchaseExpenses.value.map(expense => ({
      description: expense.description.trim(),
      amount: Number(expense.amount) || 0,
    }))

    const purchasePayload = {
      date: localDate(),
      totalPurchase: totalPurchase.value,
      providerId: selectedProvider.value.providerId,
      expenseGroupId: selectedExpenseGroup.value?.expenseGroupId || null,
      expenseGroupName: selectedExpenseGroup.value?.name || (normalizedExpenses.length > 0 ? 'Gastos varios' : null),
      expenses: normalizedExpenses,
      supplierInvoiceNumber: supplierFiscal.value.supplierInvoiceNumber || undefined,
      supplierControlNumber: supplierFiscal.value.supplierControlNumber || undefined,
      supplierInvoiceDate: supplierFiscal.value.supplierInvoiceDate
        ? supplierFiscal.value.supplierInvoiceDate.split('-').toReversed().join('')
        : undefined,
      taxableBase: supplierFiscal.value.taxableBase === '' ? totalPurchase.value : Number(supplierFiscal.value.taxableBase),
      taxAmount: Number(supplierFiscal.value.taxAmount || 0),
      deductibleTaxAmount: Number(supplierFiscal.value.deductibleTaxAmount || 0),
      nonDeductibleTaxAmount: Number(supplierFiscal.value.nonDeductibleTaxAmount || 0),
      method: payment.value.method,
      status: payment.value.status,
      dolarValue: payment.value.dolarValue,
      bsValue: payment.value.bsValue,
      exchangeRate: dolarPrice.value || undefined,
      items: cartItems.value.map(item => ({
        productId: item.productId,
        quantity: Number(item.quantity),
        price: Number(item.price),
        applyExpenses: item.applyExpenses !== false,
      })),
    }

    try {
      await purchaseStore.addItem(purchasePayload)

      selectedProvider.value = null
      selectedProductInput.value = null
      selectedExpenseGroup.value = null
      purchaseExpenses.value = []
      cartItems.value = []
      payment.value = { dolarValue: 0, bsValue: 0, method: '', status: '' }
      supplierFiscal.value = {
        supplierInvoiceNumber: '',
        supplierControlNumber: '',
        supplierInvoiceDate: '',
        taxableBase: '',
        taxAmount: 0,
        deductibleTaxAmount: 0,
        nonDeductibleTaxAmount: 0,
      }
      await productStore.getItem(1, -1, null, null)
    } catch {
      // El store ya mostró el motivo; el carrito se conserva para corregirlo
    } finally {
      loading.value = false
    }
  }

  const canSubmit = computed(() => {
    if (cartItems.value.length === 0 || !selectedProvider.value) return false
    if (hasInvalidExpenseRow.value || allocation.value.hasExpenseMismatch) return false
    // Con monto 0 es una compra a crédito: no hace falta método ni estado del pago
    if (Number(payment.value.dolarValue) > 0) return !!payment.value.method && !!payment.value.status
    return true
  })

  const providerFields = [
    { title: 'Nombre', value: 'name', type: 'text' },
    { title: 'Dirección', value: 'direction', type: 'text' },
    { title: 'Teléfono', value: 'phone', type: 'text' },
    { title: 'RIF', value: 'rif', type: 'text' },
  ]
  const productFields = [
    { title: 'Nombre', value: 'name', type: 'text' },
    { title: 'Altura', value: 'height', type: 'text', half: true },
    { title: 'Ancho', value: 'width', type: 'text', half: true },
    { title: 'Largo', value: 'length', type: 'text', half: true },
    {
      title: 'Clasificación IVA',
      value: 'taxType',
      type: 'select',
      half: true,
      options: [
        { title: 'General (16%)', value: 'G' },
        { title: 'Reducida (8%)', value: 'R' },
        { title: 'Adicional (31%)', value: 'A' },
        { title: 'Exento / exonerado', value: 'E' },
      ],
    },
    {
      title: 'Margen sobre el costo (%)',
      value: 'marginPercent',
      type: 'number',
      half: true,
      hint: 'Se usa para calcular el precio recomendado (30% si se deja vacío)',
    },
    {
      title: 'Precio de venta ($)',
      value: 'salePrice',
      type: 'number',
      half: true,
      hint: 'Déjalo vacío para usar el precio recomendado (se calcula cuando el producto tenga lotes)',
    },
    {
      title: 'Stock mínimo',
      value: 'minStock',
      type: 'number',
      half: true,
      hint: 'Por debajo de esta cantidad el producto se marca con stock bajo (10 si se deja vacío)',
    },
  ]
</script>

<template>
  <v-container class="pa-3 pa-sm-4 pb-16" fluid>
    <v-row>
      <v-col cols="12" lg="8" md="7">
        <v-card class="pa-4 pa-sm-6" elevation="2" rounded="lg">
          <h2 class="text-h5 font-weight-bold mb-4">Registro de Compra a Proveedor</h2>

          <v-row align="center" dense>
            <v-col cols="12" sm="8">
              <v-autocomplete
                v-model="selectedProvider"
                autocomplete="off"
                clearable
                hide-details
                item-title="name"
                :items="providerStore.items"
                label="Proveedor"
                return-object
                variant="solo-filled"
              />
            </v-col>

            <v-col cols="12" sm="4">
              <AddModal button-label="Nuevo proveedor" :fields="providerFields" :name-space="'Proveedor'" :store="providerStore" />
            </v-col>
          </v-row>

          <v-divider class="my-4" />

          <!-- Sección de Grupos de Gastos Varios -->
          <v-sheet border class="pa-4 mb-4 rounded-lg">
            <div class="d-flex align-center justify-space-between flex-wrap ga-2 mb-3">
              <div>
                <h3 class="text-subtitle-1 font-weight-bold">Gastos Varios (Precio Real de Compra)</h3>

                <div class="text-caption text-medium-emphasis">
                  El total de gastos se divide entre las unidades seleccionadas y se suma al costo unitario de cada lote.
                </div>
              </div>

              <div class="d-flex flex-wrap ga-2">
                <v-btn
                  color="primary"
                  prepend-icon="mdi-plus"
                  size="small"
                  variant="tonal"
                  @click="expenseDialogOpen = true"
                >
                  Nuevo grupo
                </v-btn>

                <v-btn
                  prepend-icon="mdi-cash-plus"
                  size="small"
                  variant="outlined"
                  @click="addCustomExpenseRow"
                >
                  Gasto puntual
                </v-btn>
              </div>
            </div>

            <v-autocomplete
              autocomplete="off"
              clearable
              hide-details
              item-title="name"
              :items="expenseGroupStore.items"
              label="Seleccionar grupo de gastos guardado (opcional)"
              :model-value="selectedExpenseGroup"
              prepend-inner-icon="mdi-truck-fast-outline"
              return-object
              variant="solo-filled"
              @update:model-value="onSelectExpenseGroup"
            >
              <template #item="{ props: itemProps, item }">
                <v-list-item
                  v-bind="itemProps"
                  :subtitle="`${(item?.raw ?? item)?.items?.length || 0} gastos · Total ${formatMoney((item?.raw ?? item)?.totalAmount)}`"
                />
              </template>
            </v-autocomplete>

            <div v-if="purchaseExpenses.length > 0" class="mt-3">
              <v-row
                v-for="(expense, idx) in purchaseExpenses"
                :key="idx"
                align="center"
                class="mb-2"
                dense
              >
                <v-col cols="12" sm="7">
                  <v-text-field
                    v-model="expense.description"
                    autocomplete="off"
                    density="compact"
                    hide-details
                    label="Concepto del gasto"
                    placeholder="Ej. Peaje San Antonio"
                    variant="solo-filled"
                  />
                </v-col>

                <v-col cols="9" sm="4">
                  <v-text-field
                    v-model.number="expense.amount"
                    density="compact"
                    hide-details
                    label="Monto ($)"
                    min="0"
                    prefix="$"
                    step="0.01"
                    type="number"
                    variant="solo-filled"
                  />
                </v-col>

                <v-col class="d-flex justify-end" cols="3" sm="1">
                  <v-btn
                    aria-label="Eliminar gasto"
                    color="error"
                    icon="mdi-delete-outline"
                    size="small"
                    variant="text"
                    @click="removeExpenseRow(idx)"
                  />
                </v-col>
              </v-row>

              <v-alert
                v-if="allocation.hasExpenseMismatch"
                class="mt-3"
                density="compact"
                type="warning"
                variant="tonal"
              >
                Tienes {{ formatMoney(allocation.expensesTotal) }} en gastos varios. Marca al menos un producto para dividirlos entre sus unidades.
              </v-alert>

              <v-alert
                v-else-if="allocation.expensesTotal > 0"
                class="mt-3"
                color="primary"
                density="compact"
                icon="mdi-calculator-variant"
                variant="tonal"
              >
                <div class="d-flex justify-space-between align-center flex-wrap ga-2">
                  <span>
                    <strong>{{ formatMoney(allocation.expensesTotal) }}</strong>
                    ÷ <strong>{{ allocation.eligibleUnits }}</strong> uds. aplicables
                  </span>

                  <span class="font-weight-bold">
                    +{{ formatMoney(allocation.unitExpense) }} / unidad
                  </span>
                </div>
              </v-alert>
            </div>
          </v-sheet>

          <v-expansion-panels class="mb-4">
            <v-expansion-panel title="Datos fiscales de la factura del proveedor">
              <v-expansion-panel-text>
                <v-row>
                  <v-col cols="12" md="3"><v-text-field v-model="supplierFiscal.supplierInvoiceNumber" label="Número de factura" variant="solo-filled" /></v-col>
                  <v-col cols="12" md="3"><v-text-field v-model="supplierFiscal.supplierControlNumber" label="Número de control" variant="solo-filled" /></v-col>
                  <v-col cols="12" md="3"><v-text-field v-model="supplierFiscal.supplierInvoiceDate" label="Fecha de factura" type="date" variant="solo-filled" /></v-col>
                  <v-col cols="12" md="3"><v-text-field v-model="supplierFiscal.taxableBase" label="Base imponible" type="number" variant="solo-filled" /></v-col>
                  <v-col cols="12" md="4"><v-text-field v-model="supplierFiscal.taxAmount" label="IVA causado" type="number" variant="solo-filled" /></v-col>
                  <v-col cols="12" md="4"><v-text-field v-model="supplierFiscal.deductibleTaxAmount" label="Crédito fiscal deducible" type="number" variant="solo-filled" /></v-col>
                  <v-col cols="12" md="4"><v-text-field v-model="supplierFiscal.nonDeductibleTaxAmount" label="Crédito fiscal no deducible" type="number" variant="solo-filled" /></v-col>
                </v-row>
              </v-expansion-panel-text>
            </v-expansion-panel>
          </v-expansion-panels>

          <h3 class="text-subtitle-1 font-weight-bold mb-2">Agregar Productos</h3>

          <v-row align="center" dense>
            <v-col cols="12" sm="8">
              <v-autocomplete
                v-model="selectedProductInput"
                autocomplete="off"
                clearable
                hide-details
                item-title="name"
                :items="productStore.items"
                label="Buscar y seleccionar producto..."
                prepend-inner-icon="mdi-magnify"
                return-object
                variant="solo-filled"
                @update:model-value="addProductToCart"
              />
            </v-col>

            <v-col cols="12" sm="4">
              <AddModal button-label="Nuevo producto" :fields="productFields" :name-space="'Productos'" :store="productStore" />
            </v-col>
          </v-row>

          <div class="mt-4">
            <div
              v-for="(item, index) in cartItems"
              :key="item.productId"
              class="d-flex align-center flex-wrap ga-3 mb-3 pa-3 rounded-lg border"
            >
              <div class="flex-grow-1" style="min-width: 180px;">
                <div class="font-weight-bold text-body-1">{{ item.name }}</div>
                <div class="text-caption text-medium-emphasis">Stock actual: {{ item.totalQuantity }}</div>

                <div class="text-caption text-medium-emphasis">
                  Subtotal proveedor: {{ formatMoney(allocation.items[index]?.subTotal) }}
                </div>

                <div
                  v-if="allocation.items[index]?.expensePerUnit > 0"
                  class="text-caption font-weight-bold text-primary mt-1"
                >
                  + {{ formatMoney(allocation.items[index].expensePerUnit) }}/ud. gastos
                  → Precio real de compra: {{ formatMoney(allocation.items[index].realUnitPrice) }} / ud.
                </div>
              </div>

              <v-checkbox
                v-if="allocation.expensesTotal > 0"
                v-model="item.applyExpenses"
                color="primary"
                density="compact"
                hide-details
                label="Aplicar gastos"
              />

              <div style="flex: 1 1 100px; max-width: 140px;">
                <v-text-field
                  v-model.number="item.quantity"
                  hide-details
                  label="Cant."
                  min="1"
                  type="number"
                  variant="solo-filled"
                />
              </div>

              <div style="flex: 1 1 130px; max-width: 170px;">
                <v-text-field
                  v-model.number="item.price"
                  hide-details
                  label="Costo Prov. ($)"
                  min="0"
                  step="0.01"
                  type="number"
                  variant="solo-filled"
                />
              </div>

              <v-btn
                aria-label="Eliminar producto"
                color="error"
                icon="mdi-delete-outline"
                variant="text"
                @click="removeItem(index)"
              />
            </div>

            <div v-if="cartItems.length === 0" class="text-center text-medium-emphasis py-6 border rounded-lg">
              No hay productos agregados a esta compra.
            </div>

            <v-card-title class="mt-6 pa-0 mb-3">
              Datos del Pago Inicial al Proveedor
            </v-card-title>

            <v-row>
              <v-col cols="12" sm="6">
                <v-label text="Método de Pago" />

                <v-select
                  v-model="payment.method"
                  :items="payMethods"
                  placeholder="Seleccionar método"
                  variant="solo-filled"
                />
              </v-col>

              <v-col cols="12" sm="6">
                <v-label text="Monto Pagado ($)" />

                <v-text-field
                  v-model.number="payment.dolarValue"
                  prefix="$"
                  step="0.01"
                  type="number"
                  variant="solo-filled"
                />
              </v-col>
            </v-row>

            <v-row>
              <v-col cols="12" sm="6">
                <v-label text="Estado del Pago" />

                <v-select
                  v-model="payment.status"
                  :items="statusOptions"
                  placeholder="Seleccionar estado"
                  variant="solo-filled"
                />
              </v-col>

              <v-col cols="12" sm="6">
                <v-label text="Monto Pagado en Bolívares" />

                <v-text-field
                  v-model="payment.bsValue"
                  prefix="Bs."
                  step="0.01"
                  type="number"
                  variant="solo-filled"
                  @blur="formatBsOnBlur"
                  @focus="isUserTypingBs = true"
                />
              </v-col>
            </v-row>
          </div>
        </v-card>
      </v-col>

      <v-col cols="12" lg="4" md="5">
        <v-card class="pa-4 pa-sm-6" elevation="3" rounded="lg">
          <h3 class="text-h6 font-weight-bold mb-4">Resumen de Compra</h3>

          <div class="mb-4">
            <div
              v-for="(item, index) in allocation.items"
              :key="item.productId || index"
              class="mb-2 text-body-2"
            >
              <div class="d-flex justify-space-between">
                <span>{{ item.quantity }}x {{ item.name }}</span>
                <span class="font-weight-medium">{{ formatMoney(item.subTotal) }}</span>
              </div>

              <div v-if="item.expensePerUnit > 0" class="text-caption text-primary">
                Costo real: {{ formatMoney(item.realUnitPrice) }}/ud. (base {{ formatMoney(item.unitPrice) }} + {{ formatMoney(item.expensePerUnit) }})
              </div>
            </div>
          </div>

          <v-divider class="my-4" />

          <div class="d-flex justify-space-between align-center mb-2 text-body-2">
            <span>Mercancía (Proveedor)</span>
            <span class="font-weight-medium">{{ formatMoney(allocation.totalPurchase) }}</span>
          </div>

          <template v-if="allocation.expensesTotal > 0">
            <div class="d-flex justify-space-between align-center mb-2 text-body-2">
              <span>
                Gastos varios
                <span v-if="selectedExpenseGroup?.name" class="text-caption text-medium-emphasis">
                  ({{ selectedExpenseGroup.name }})
                </span>
              </span>

              <span class="font-weight-medium">{{ formatMoney(allocation.expensesTotal) }}</span>
            </div>

            <div class="d-flex justify-space-between align-center mb-3 text-body-1 font-weight-bold">
              <span>Costo Total Real</span>
              <span class="text-success">{{ formatMoney(allocation.totalRealCost) }}</span>
            </div>

            <v-divider class="my-3" />
          </template>

          <div class="d-flex justify-space-between align-center mb-2">
            <span class="text-subtitle-1 font-weight-medium">Total Proveedor (USD)</span>
            <span class="text-h5 font-weight-bold text-primary">{{ formatMoney(totalPurchase) }}</span>
          </div>

          <div class="d-flex justify-space-between align-center mb-6">
            <span class="text-subtitle-1 font-weight-medium">Total Proveedor (Bs.)</span>
            <span class="text-h6 font-weight-bold text-primary">Bs.{{ (totalPurchase * dolarPrice).toFixed(2) }}</span>
          </div>

          <v-btn
            block
            color="primary"
            :disabled="!canSubmit"
            elevation="2"
            :loading="loading"
            rounded="pill"
            size="large"
            @click="handleSubmit"
          >
            Procesar Compra
          </v-btn>
        </v-card>
      </v-col>
    </v-row>

    <ExpenseGroupDialog
      v-model="expenseDialogOpen"
      @saved="onExpenseGroupSaved"
    />
  </v-container>
</template>

<style scoped>
.border-dashed {
  border: 2px dashed #ccc;
}
</style>
