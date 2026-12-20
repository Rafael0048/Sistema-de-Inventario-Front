<script setup>
  import { computed, onMounted, ref, watch } from 'vue'
  import AddModal from '@/components/AddModal.vue'
  import { usePaymentConversion } from '../composables/useExchangeRate'
  import { useAlertStore } from '../stores/alertStore'
  import { useAuthStore } from '../stores/authStore'
  import { useClientStore } from '../stores/clientStore'
  import { useProductStore } from '../stores/productStore'
  import { useSaleStore } from '../stores/saleStore'
  import apiCall from '../utiliy/ApiCall'
  import { localDate } from '../utiliy/dates'
  import { formatMoney } from '../utiliy/format'
  import { isForeignFxMethod, isForeignMethod, isVesMethod, PAYMENT_METHODS } from '../utiliy/paymentMethods'
  import { printReceipt } from '../utiliy/printHtml'
  const authStore = useAuthStore()
  const alertStore = useAlertStore()
  const productStore = useProductStore()
  const clientStore = useClientStore()
  const saleStore = useSaleStore()
  const loading = ref(false)
  const selectedClient = ref(null)
  const selectedProductInput = ref(null)
  const fiscalRates = ref({ enabled: false, taxpayerType: 'Ordinario', generalRate: 16, reducedRate: 8, luxuryRate: 31, igtfAgent: false, igtfRate: 3 })
  const payment = ref({
    dolarValue: 0,
    bsValue: 0,
    currencyAmount: 0,
    currencyToUsdRate: 1,
  })
  // Tasa del dólar y sincronización USD ↔ Bs
  const { dolarPrice, rateSource, setManualExchangeRate, isUserTypingBs, formatBsOnBlur } = usePaymentConversion(payment)
  const manualRateInput = ref('')
  const cartItems = ref([])
  const payMethods = PAYMENT_METHODS
  const statusOptions = ['Pendiente', 'Confirmado']
  const foreignFxMethod = computed(() => isForeignFxMethod(payment.value.method))
  const localVesMethod = computed(() => isVesMethod(payment.value.method))
  watch(
    () => [payment.value.method, payment.value.currencyAmount, payment.value.currencyToUsdRate],
    ([method, amount, rate]) => {
      if (isForeignFxMethod(method)) {
        payment.value.dolarValue = Number(((Number(amount) || 0) * (Number(rate) || 0)).toFixed(2))
      }
    },
  )
  onMounted(async () => {
    // itemsPerPage = -1: todos los productos con stock y todos los clientes (antes solo llegaban 10)
    await Promise.all([
      productStore.getItem(1, -1, null, null, true),
      clientStore.getItem(1, -1),
      apiCall('get', '/fiscal/rates')
        .then(res => {
          fiscalRates.value = res.data
        })
        .catch(() => {
          fiscalRates.value = { enabled: false }
        }),
    ])
  })

  function addProductToCart (product) {
    if (!product) return

    const existingItem = cartItems.value.find(item => item.productId === product.productId)

    if (existingItem) {
      existingItem.quantity += 1
    } else {
      // Precio efectivo del producto: el de venta manual o, si no hay, el recomendado
      const initialPrice = Number(product.price) || 0

      cartItems.value.push({
        productId: product.productId,
        name: product.name,
        taxType: product.taxType || 'G',
        quantity: 1,
        totalQuantity: product.quantity,
        price: initialPrice,
        cost: product.cost,
        recommendedPrice: product.recommendedPrice,
      })
    }

    selectedProductInput.value = null
  }

  function removeItem (index) {
    cartItems.value.splice(index, 1)
  }

  const subtotalSale = computed(() => {
    return cartItems.value.reduce((sum, item) => sum + (item.quantity * item.price), 0)
  })

  const taxAmount = computed(() => {
    if (!fiscalRates.value.enabled || fiscalRates.value.taxpayerType === 'Formal') return 0
    const rateMap = {
      G: Number(fiscalRates.value.generalRate || 0),
      R: Number(fiscalRates.value.reducedRate || 0),
      A: Number(fiscalRates.value.luxuryRate || 0),
      E: 0,
    }
    const bases = { G: 0, R: 0, A: 0 }
    for (const item of cartItems.value) {
      const type = item.taxType || 'G'
      if (bases[type] !== undefined) {
        bases[type] += Number(item.quantity) * Number(item.price)
      }
    }
    const tax = Object.entries(bases).reduce((sum, [type, base]) => {
      return sum + Math.round((base * rateMap[type] / 100) * 100) / 100
    }, 0)
    return Math.round(tax * 100) / 100
  })

  const totalSale = computed(() => Math.round((subtotalSale.value + taxAmount.value) * 100) / 100)

  const igtfAmount = computed(() => {
    if (!fiscalRates.value.enabled || !fiscalRates.value.igtfAgent || !isForeignMethod(payment.value.method)) return 0
    const base = Math.min(Math.max(Number(payment.value.dolarValue) || 0, 0), totalSale.value)
    return Math.round((base * Number(fiscalRates.value.igtfRate || 0) / 100) * 100) / 100
  })

  function applyManualRate () {
    const val = Number(manualRateInput.value)
    if (val > 0) setManualExchangeRate(val)
  }

  // El monto pagado arranca igual al total con IVA; el equivalente en Bs lo calcula usePaymentConversion
  watch(totalSale, newTotal => {
    payment.value.dolarValue = newTotal
  }, { immediate: true })

  const canSubmit = computed(() => {
    if (cartItems.value.length === 0 || !selectedClient.value) return false
    const amount = Number(payment.value.dolarValue) || 0
    if (!payment.value.method) return amount === 0
    if (amount <= 0 || !payment.value.status) return false
    if (localVesMethod.value && (!(Number(payment.value.bsValue) > 0) || !(dolarPrice.value > 0))) return false
    if (foreignFxMethod.value && (!(Number(payment.value.currencyAmount) > 0) || !(Number(payment.value.currencyToUsdRate) > 0))) return false
    return true
  })

  async function handleSubmit () {
    if (!selectedClient.value) return alertStore.showAlert('warning', 'Selecciona un cliente', 'Datos incompletos')
    if (cartItems.value.length === 0) return alertStore.showAlert('warning', 'Agrega al menos un producto', 'Datos incompletos')

    const isVesPayment = localVesMethod.value
    let currencyAmount = Number(payment.value.dolarValue)
    let currencyToUsdRate = 1
    if (foreignFxMethod.value) {
      currencyAmount = Number(payment.value.currencyAmount)
      currencyToUsdRate = Number(payment.value.currencyToUsdRate)
    } else if (isVesPayment) {
      currencyAmount = Number(payment.value.bsValue)
      currencyToUsdRate = dolarPrice.value > 0 ? 1 / dolarPrice.value : undefined
    }
    const salePayload = {
      date: localDate(),
      totalSale: totalSale.value,
      clientId: selectedClient.value.clientId,
      method: payment.value.method,
      status: payment.value.status,
      dolarValue: payment.value.dolarValue,
      bsValue: payment.value.bsValue,
      exchangeRate: dolarPrice.value || undefined,
      currencyAmount,
      currencyToUsdRate,
      items: cartItems.value.map(item => ({
        productId: item.productId,
        lotId: item.lotId,
        quantity: Number(item.quantity),
        price: item.price,
      })),
    }

    loading.value = true
    try {
      const sale = await saleStore.addItem(salePayload)
      lastSale.value = sale
      // Solo se limpia el formulario si la venta se registró
      selectedClient.value = null
      selectedProductInput.value = null
      cartItems.value = []
      payment.value = {
        dolarValue: 0,
        bsValue: 0,
        currencyAmount: 0,
        currencyToUsdRate: 1,
      }
      // Recargar para mostrar el stock actualizado
      await productStore.getItem(1, -1, null, null, true)
    } catch {
      // El store ya mostró el motivo (p. ej. stock insuficiente); el carrito se conserva
    } finally {
      loading.value = false
    }
  }
  // Venta recién registrada: se ofrece imprimir su recibo
  const lastSale = ref(null)
  const printingReceipt = ref(false)
  async function printLastReceipt () {
    printingReceipt.value = true
    try {
      printReceipt(await saleStore.getReceipt(lastSale.value.saleId))
      lastSale.value = null
    } catch {
      // El store ya mostró el motivo
    } finally {
      printingReceipt.value = false
    }
  }

  const clientsFields = [
    { title: 'Nombre', value: 'name', type: 'text' },
    { title: 'Apellido', value: 'lastName', type: 'text' },
    { title: 'Teléfono', value: 'phone', type: 'text' },
    { title: 'Identificación', value: 'identification', type: 'text' },
  ]

</script>

<template>
  <v-container class="pa-4" fluid>
    <v-row>
      <v-col cols="12" lg="8" md="7">
        <v-card class="pa-6" elevation="2" rounded="lg">
          <h2 class="text-h5 font-weight-bold mb-4">Registro de Venta</h2>

          <v-row>
            <v-col cols="12" sm="6">
              <v-autocomplete
                v-model="selectedClient"
                autocomplete="off"
                clearable
                item-title="name"
                :items="clientStore.items"
                label="Cliente"
                return-object
                variant="solo-filled"
              />
            </v-col>

            <v-col cols="12" md="6">
              <AddModal :fields="clientsFields" :name-space="'Cliente'" :store="clientStore" />
            </v-col>
          </v-row>

          <v-divider class="my-4" />

          <h3 class="text-subtitle-1 font-weight-bold mb-2">Agregar Productos</h3>

          <v-autocomplete
            v-model="selectedProductInput"
            autocomplete="off"
            clearable
            item-title="name"
            :items="productStore.items"
            label="Buscar y seleccionar producto..."
            prepend-inner-icon="mdi-magnify"
            return-object
            variant="solo-filled"
            @update:model-value="addProductToCart"
          />

          <div class="mt-4">
            <div
              v-for="(item, index) in cartItems"
              :key="item.productId"
              class="d-flex align-center ga-3 mb-3 pa-3 rounded-lg border bg-grey-lighten-5"
            >
              <div class="flex-grow-1">
                <div class="font-weight-bold text-body-1">{{ item.name }}</div>
                <div class="text-caption text-grey"> Cantidad en inventario: {{ item.totalQuantity }}</div>
                <div class="text-caption text-grey">Subtotal: ${{ (item.quantity * item.price).toFixed(2) }}</div>

                <div v-if="authStore.hasRole('Administrador')" class="text-caption text-grey">
                  Costo: {{ formatMoney(item.cost) }} · Recomendado: {{ formatMoney(item.recommendedPrice) }}
                </div>

                <div v-if="item.cost && Number(item.price) < Number(item.cost)" class="text-caption text-error font-weight-bold">
                  El precio está por debajo del costo: esta venta deja pérdida
                </div>
              </div>

              <div style="width: 100px;">
                <v-text-field
                  v-model.number="item.quantity"
                  hide-details
                  label="Cant."
                  :max="item.totalQuantity"
                  min="1"
                  type="number"
                  variant="solo-filled"
                />
              </div>

              <div style="width: 120px;">
                <v-text-field
                  v-model.number="item.price"
                  :disabled="!authStore.hasRole('Administrador')"
                  hide-details
                  label="Precio ($)"
                  step="0.01"
                  type="number"
                  variant="solo-filled"
                />
              </div>

              <v-btn
                color="error"
                icon="mdi-delete-outline"
                variant="text"
                @click="removeItem(index)"
              />
            </div>

            <div v-if="cartItems.length === 0" class="text-center text-grey py-6 border rounded-lg">
              No hay productos agregados a esta venta.
            </div>

            <v-card-title class="mt-6">
              Datos del Pago
            </v-card-title>

            <v-row>
              <v-col cols="12" sm="6">
                <v-label text="Método de Pago" />

                <v-select
                  v-model="payment.method"
                  clearable
                  :items="payMethods"
                  placeholder="Pago movil"
                  variant="solo-filled"
                />
              </v-col>

              <v-col cols="12" sm="6">
                <v-label text="Monto abonado (equivalente USD)" />

                <v-text-field
                  v-model.number="payment.dolarValue"
                  :disabled="foreignFxMethod"
                  prefix="$"
                  step="0.01"
                  type="number"
                  variant="solo-filled"
                />
              </v-col>

              <v-col v-if="foreignFxMethod" cols="12" sm="6">
                <v-text-field
                  v-model.number="payment.currencyAmount"
                  :label="payment.method === 'Efectivo EUR' ? 'Monto recibido en EUR' : 'Monto recibido en cripto'"
                  step="0.0001"
                  type="number"
                  variant="solo-filled"
                />
              </v-col>

              <v-col v-if="foreignFxMethod" cols="12" sm="6">
                <v-text-field
                  v-model.number="payment.currencyToUsdRate"
                  :label="payment.method === 'Efectivo EUR' ? 'USD por EUR (tasa documentada)' : 'USD por unidad cripto (tasa documentada)'"
                  step="0.000001"
                  type="number"
                  variant="solo-filled"
                />
              </v-col>
            </v-row>

            <v-alert
              v-if="localVesMethod && !dolarPrice"
              class="mb-3"
              density="compact"
              type="warning"
              variant="tonal"
            >
              No se pudo obtener la tasa BCV automáticamente. Ingresa una tasa manual para continuar.
            </v-alert>

            <v-row v-if="!dolarPrice || rateSource === 'manual' || rateSource === 'cache'" class="mb-2" dense>
              <v-col cols="12" sm="6">
                <v-text-field
                  v-model.number="manualRateInput"
                  density="compact"
                  hide-details
                  label="Tasa manual Bs/USD"
                  :placeholder="dolarPrice ? String(dolarPrice) : 'Ej. 36.50'"
                  step="0.01"
                  type="number"
                  variant="outlined"
                />
              </v-col>

              <v-col class="d-flex align-center" cols="12" sm="6">
                <v-btn color="primary" size="small" variant="tonal" @click="applyManualRate">
                  Aplicar tasa
                </v-btn>
              </v-col>
            </v-row>

            <v-row>
              <v-col cols="12" sm="6">
                <v-label text="Estado del Pago" />

                <v-select
                  v-model="payment.status"
                  :items="statusOptions"
                  placeholder="Pagado"
                  variant="solo-filled"
                />
              </v-col>

              <v-col cols="12" sm="6">
                <v-label text="Monto Pagada en Bolívares" />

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
        <v-card class="pa-6 bg-grey-lighten-4" elevation="3" rounded="lg">
          <h3 class="text-h6 font-weight-bold mb-4">Resumen</h3>

          <div class="mb-4">
            <div
              v-for="item in cartItems"
              :key="item.productId"
              class="d-flex justify-space-between mb-2 text-body-2"
            >
              <span>{{ item.quantity }}x {{ item.name }}</span>
              <span class="font-weight-medium">${{ (item.quantity * item.price).toFixed(2) }}</span>
            </div>
          </div>

          <v-divider class="my-4" />

          <div v-if="fiscalRates.enabled" class="d-flex justify-space-between align-center mb-2 text-body-2">
            <span>Subtotal</span>
            <span>${{ subtotalSale.toFixed(2) }}</span>
          </div>

          <div v-if="fiscalRates.enabled" class="d-flex justify-space-between align-center mb-2 text-body-2">
            <span>IVA</span>
            <span>${{ taxAmount.toFixed(2) }}</span>
          </div>

          <div class="d-flex justify-space-between align-center mb-4">
            <span class="text-h6 font-weight-medium">Total</span>
            <span class="text-h5 font-weight-bold text-primary">${{ totalSale.toFixed(2) }}</span>
          </div>

          <div v-if="igtfAmount > 0" class="d-flex justify-space-between align-center mb-4 text-body-2 text-warning">
            <span>IGTF estimado ({{ fiscalRates.igtfRate }}%)</span>
            <span class="font-weight-bold">${{ igtfAmount.toFixed(2) }}</span>
          </div>

          <div class="d-flex justify-space-between align-center mb-6">
            <span class="text-h6 font-weight-medium">Total Bs.</span>
            <span class="text-h5 font-weight-bold text-primary">Bs.{{ (totalSale * dolarPrice).toFixed(2) }}</span>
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
            Procesar Venta
          </v-btn>
        </v-card>
      </v-col>
    </v-row>

    <v-dialog max-width="420" :model-value="!!lastSale" @update:model-value="value => { if (!value) lastSale = null }">
      <v-card v-if="lastSale" class="pa-4" :title="`Venta #${lastSale.saleId} registrada`">
        <v-card-text>¿Quieres imprimir el recibo? Desde el diálogo de impresión también puedes guardarlo como PDF.</v-card-text>

        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="lastSale = null">Cerrar</v-btn>

          <v-btn
            color="primary"
            :loading="printingReceipt"
            prepend-icon="mdi-printer"
            variant="flat"
            @click="printLastReceipt"
          >Imprimir recibo</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>

<style scoped>
.border-dashed {
    border: 2px dashed #ccc;
}
</style>
