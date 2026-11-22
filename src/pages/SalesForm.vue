<script setup>
  import { computed, onMounted, ref, watch } from 'vue'
  import AddModal from '@/components/AddModal.vue'
  import { usePaymentConversion } from '../composables/useExchangeRate'
  import { useAlertStore } from '../stores/alertStore'
  import { useAuthStore } from '../stores/authStore'
  import { useClientStore } from '../stores/clientStore'
  import { useProductStore } from '../stores/productStore'
  import { useSaleStore } from '../stores/saleStore'
  import { localDate } from '../utiliy/dates'
  import { formatMoney } from '../utiliy/format'
  import { printReceipt } from '../utiliy/printHtml'
  const authStore = useAuthStore()
  const alertStore = useAlertStore()
  const productStore = useProductStore()
  const clientStore = useClientStore()
  const saleStore = useSaleStore()
  const loading = ref(false)
  const selectedClient = ref(null)
  const selectedProductInput = ref(null)
  const payment = ref({
    dolarValue: 0,
    bsValue: 0,
    // method : '',
    // status : ''
  })
  // Tasa del dólar y sincronización USD ↔ Bs
  const { dolarPrice, isUserTypingBs, formatBsOnBlur } = usePaymentConversion(payment)
  const cartItems = ref([])
  const payMethods = ['Efectivo', 'Pago móvil', 'Transferencia']
  const statusOptions = ['Pendiente', 'Confirmado']
  onMounted(async () => {
    // itemsPerPage = -1: todos los productos con stock y todos los clientes (antes solo llegaban 10)
    await productStore.getItem(1, -1, null, null, true)
    await clientStore.getItem(1, -1)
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

  const totalSale = computed(() => {
    return cartItems.value.reduce((sum, item) => sum + (item.quantity * item.price), 0)
  })

  // El monto pagado arranca igual al total; el equivalente en Bs lo calcula usePaymentConversion
  watch(totalSale, newTotal => {
    payment.value.dolarValue = newTotal
  }, { immediate: true })

  const canSubmit = computed(() => {
    if (cartItems.value.length === 0 || !selectedClient.value) return false
    // Con monto 0 es una venta a crédito: no hace falta método ni estado del pago
    if (Number(payment.value.dolarValue) > 0) return !!payment.value.method && !!payment.value.status
    return true
  })

  async function handleSubmit () {
    if (!selectedClient.value) return alertStore.showAlert('warning', 'Selecciona un cliente', 'Datos incompletos')
    if (cartItems.value.length === 0) return alertStore.showAlert('warning', 'Agrega al menos un producto', 'Datos incompletos')

    const salePayload = {
      date: localDate(),
      totalSale: totalSale.value,
      clientId: selectedClient.value.clientId,
      method: payment.value.method,
      status: payment.value.status,
      dolarValue: payment.value.dolarValue,
      bsValue: payment.value.bsValue,
      exchangeRate: dolarPrice.value || undefined,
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
      payment.value = { dolarValue: 0, bsValue: 0 }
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
                  :items="payMethods"
                  placeholder="Pago movil"
                  variant="solo-filled"
                />
              </v-col>

              <v-col cols="12" sm="6">
                <v-label text="Monto Pagado" />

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

          <div class="d-flex justify-space-between align-center mb-6">
            <span class="text-h6 font-weight-medium">Total</span>
            <span class="text-h5 font-weight-bold text-primary">${{ totalSale.toFixed(2) }}</span>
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
