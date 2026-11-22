<script setup>
  import { computed, onMounted, ref, watch } from 'vue'
  import AddModal from '@/components/AddModal.vue'
  import { usePaymentConversion } from '../composables/useExchangeRate'
  import { useAlertStore } from '../stores/alertStore'
  import { useAuthStore } from '../stores/authStore'
  import { useProductStore } from '../stores/productStore'
  import { useProviderStore } from '../stores/providerStore'
  import { usePurchaseStore } from '../stores/purchaseStore'
  import { localDate } from '../utiliy/dates'

  const authStore = useAuthStore()
  const alertStore = useAlertStore()
  const productStore = useProductStore()
  const providerStore = useProviderStore()
  const purchaseStore = usePurchaseStore()

  const loading = ref(false)
  const selectedProvider = ref(null)
  const selectedProductInput = ref(null)

  const payment = ref({
    dolarValue: 0,
    bsValue: 0,
    method: '',
    status: '',
  })
  // Tasa del dólar y sincronización USD ↔ Bs
  const { dolarPrice, isUserTypingBs, formatBsOnBlur } = usePaymentConversion(payment)

  const cartItems = ref([])
  const payMethods = ['Efectivo', 'Pago móvil', 'Transferencia']
  const statusOptions = ['Pendiente', 'Confirmado']

  onMounted(async () => {
    // itemsPerPage = -1: todos los productos y proveedores (antes solo llegaban 10)
    await productStore.getItem(1, -1, null, null)
    await providerStore.getItem(1, -1)
  })

  function addProductToCart (product) {
    if (!product) return

    const existingItem = cartItems.value.find(item => item.productId === product.productId)

    if (existingItem) {
      existingItem.quantity += 1
    } else {
      // Costo de referencia: el de la última compra del producto
      const initialPrice = Number(product.lastCost) || 0
      cartItems.value.push({
        productId: product.productId,
        name: product.name,
        quantity: 1,
        totalQuantity: product.quantity, // Referencia de stock actual
        price: initialPrice,
      })
    }

    selectedProductInput.value = null
  }

  function removeItem (index) {
    cartItems.value.splice(index, 1)
  }

  const totalPurchase = computed(() => {
    return cartItems.value.reduce((sum, item) => sum + (item.quantity * item.price), 0)
  })

  // El monto pagado arranca igual al total; el equivalente en Bs lo calcula usePaymentConversion
  watch(totalPurchase, newTotal => {
    payment.value.dolarValue = newTotal
  }, { immediate: true })

  async function handleSubmit () {
    if (!selectedProvider.value) return alertStore.showAlert('warning', 'Selecciona un proveedor', 'Datos incompletos')
    if (cartItems.value.length === 0) return alertStore.showAlert('warning', 'Agrega al menos un producto', 'Datos incompletos')

    loading.value = true

    const purchasePayload = {
      date: localDate(),
      totalPurchase: totalPurchase.value,
      providerId: selectedProvider.value.providerId,
      method: payment.value.method,
      status: payment.value.status,
      dolarValue: payment.value.dolarValue,
      bsValue: payment.value.bsValue,
      exchangeRate: dolarPrice.value || undefined,
      items: cartItems.value.map(item => ({
        productId: item.productId,
        quantity: Number(item.quantity),
        price: item.price,
      })),
    }

    try {
      await purchaseStore.addItem(purchasePayload)

      selectedProvider.value = null
      selectedProductInput.value = null
      cartItems.value = []
      payment.value = { dolarValue: 0, bsValue: 0, method: '', status: '' }
      await productStore.getItem(1, -1, null, null)
    } catch {
    // El store ya mostró el motivo; el carrito se conserva para corregirlo
    } finally {
      loading.value = false
    }
  }

  const canSubmit = computed(() => {
    if (cartItems.value.length === 0 || !selectedProvider.value) return false
    // Con monto 0 es una compra a crédito: no hace falta método ni estado del pago
    if (Number(payment.value.dolarValue) > 0) return !!payment.value.method && !!payment.value.status
    return true
  })

  const providerFields = [
    { title: 'Nombre', value: 'name', type: 'text' },
    { title: 'Dirección', value: 'direction', type: 'text' },
    { title: 'Teléfono', value: 'phone', type: 'text' },
  ]
  const productFields = [
    { title: 'Nombre', value: 'name', type: 'text' },
    { title: 'Altura', value: 'height', type: 'text' },
    { title: 'Ancho', value: 'width', type: 'text' },
    { title: 'Largo', value: 'length', type: 'text' },
  ]
</script>

<template>
  <v-container class="pa-4" fluid>
    <v-row>
      <v-col cols="12" lg="8" md="7">
        <v-card class="pa-6" elevation="2" rounded="lg">
          <h2 class="text-h5 font-weight-bold mb-4">Registro de Compra a Proveedor</h2>

          <v-row>
            <v-col cols="12" sm="6">
              <v-autocomplete
                v-model="selectedProvider"
                autocomplete="off"
                clearable
                item-title="name"
                :items="providerStore.items"
                label="Proveedor"
                return-object
                variant="solo-filled"
              />
            </v-col>

            <v-col cols="12" md="6">
              <AddModal :fields="providerFields" :name-space="'Proveedor'" :store="providerStore" />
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

          <AddModal :fields="productFields" :name-space="'Productos'" :store="productStore" />

          <div class="mt-4">
            <div
              v-for="(item, index) in cartItems"
              :key="item.productId"
              class="d-flex align-center ga-3 mb-3 pa-3 rounded-lg border bg-grey-lighten-5"
            >
              <div class="flex-grow-1">
                <div class="font-weight-bold text-body-1">{{ item.name }}</div>
                <div class="text-caption text-grey"> Stock actual: {{ item.totalQuantity }}</div>
                <div class="text-caption text-grey">Subtotal: ${{ (item.quantity * item.price).toFixed(2) }}</div>
              </div>

              <div style="width: 100px;">
                <v-text-field
                  v-model.number="item.quantity"
                  hide-details
                  label="Cant."
                  min="1"
                  type="number"
                  variant="solo-filled"
                />
              </div>

              <div style="width: 130px;">
                <v-text-field
                  v-model.number="item.price"
                  hide-details
                  label="Costo U. ($)"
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
              No hay productos agregados a esta compra.
            </div>

            <v-card-title class="mt-6 pa-0 mb-3">
              Datos del Pago Inicial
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
        <v-card class="pa-6 bg-grey-lighten-4" elevation="3" rounded="lg">
          <h3 class="text-h6 font-weight-bold mb-4">Resumen de Compra</h3>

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

          <div class="d-flex justify-space-between align-center mb-4">
            <span class="text-h6 font-weight-medium">Total USD</span>
            <span class="text-h5 font-weight-bold text-primary">${{ totalPurchase.toFixed(2) }}</span>
          </div>

          <div class="d-flex justify-space-between align-center mb-6">
            <span class="text-h6 font-weight-medium">Total Bs.</span>
            <span class="text-h5 font-weight-bold text-primary">Bs.{{ (totalPurchase * dolarPrice).toFixed(2) }}</span>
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
  </v-container>
</template>

<style scoped>
.border-dashed {
  border: 2px dashed #ccc;
}
</style>
