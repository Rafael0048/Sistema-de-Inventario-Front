<script setup>
  import { computed, onMounted, ref, watch } from 'vue'
  import { groupMovementItems, useConfirmUndo, useDocumentEditor } from '../composables/useDocumentEditor'
  import { usePaymentConversion } from '../composables/useExchangeRate'
  import { useAuthStore } from '../stores/authStore'
  import { useClientStore } from '../stores/clientStore'
  import { useProductStore } from '../stores/productStore'
  import { useSaleStore } from '../stores/saleStore'
  import { localDate } from '../utiliy/dates'
  import { isForeignFxMethod, isVesMethod, PAYMENT_METHODS } from '../utiliy/paymentMethods'
  import { printReceipt } from '../utiliy/printHtml'
  const authStore = useAuthStore()
  const saleStore = useSaleStore()
  const clientStore = useClientStore()
  const productStore = useProductStore()
  const sales = ref([])
  const loading = ref(false)
  const dialog = ref(false)
  const dialogEdit = ref(false)
  const dialogPayment = ref(false)
  const selectedSale = ref(null)
  const editingSale = ref(null)
  const editLoading = ref(false)
  const editForm = ref({
    clientId: null,
    date: '',
    status: 'Confirmado',
    paymentStatus: 'Confirmado',
    method: 'Efectivo Bs',
    dolarValue: 0,
    bsValue: 0,
    items: [],
  })
  const { editProduct, editTotal, removeEditProduct } = useDocumentEditor(editForm, {
    defaultPrice: product => product.price,
  })
  const payment = ref({
    dolarValue: 0,
    bsValue: 0,
    method: 'Efectivo Bs',
    status: 'Confirmado',
    date: localDate(),
    currencyAmount: 0,
    currencyToUsdRate: 1,
  })
  // Tasa del dólar y sincronización USD ↔ Bs del diálogo de pago
  const { dolarPrice, isUserTypingBs, formatBsOnBlur } = usePaymentConversion(payment)
  const foreignFxMethod = computed(() => isForeignFxMethod(payment.value.method))
  const localVesMethod = computed(() => isVesMethod(payment.value.method))
  const canAddPayment = computed(() => {
    if (!(Number(payment.value.dolarValue) > 0) || !payment.value.method || !payment.value.status || !payment.value.date) return false
    if (localVesMethod.value && (!(Number(payment.value.bsValue) > 0) || !(dolarPrice.value > 0))) return false
    if (foreignFxMethod.value && (!(Number(payment.value.currencyAmount) > 0) || !(Number(payment.value.currencyToUsdRate) > 0))) return false
    return true
  })
  watch(
    () => [payment.value.method, payment.value.currencyAmount, payment.value.currencyToUsdRate],
    ([method, amount, rate]) => {
      if (['Efectivo EUR', 'Criptoactivo'].includes(method)) {
        payment.value.dolarValue = Number(((Number(amount) || 0) * (Number(rate) || 0)).toFixed(2))
      }
    },
  )
  const editingPaymentId = ref(null)
  const search = ref('')
  // Alterna entre ventas activas y anuladas (historial)
  const showAnnulled = ref(false)
  let lastOptions = { page: 1, itemsPerPage: 10, sortBy: [] }
  watch(showAnnulled, () => loadItems({ ...lastOptions, page: 1, search: search.value }))

  const printingReceiptId = ref(null)
  async function printSaleReceipt (sale) {
    printingReceiptId.value = sale.saleId
    try {
      printReceipt(await saleStore.getReceipt(sale.saleId))
    } catch {
    // El store ya mostró el motivo
    } finally {
      printingReceiptId.value = null
    }
  }
  let timeoutId = null
  function startEdit (pay) {
    editingPaymentId.value = pay.paymentId
    payment.value.status = pay.status
  }

  function cancelEdit () {
    editingPaymentId.value = null
  }

  async function saveStatus (pay) {
    try {
      await saleStore.editPayment(pay.paymentId, {
        ...pay,
        status: payment.value.status,
      })

      pay.status = payment.value.status
      const updatedSale = saleStore.items.find(s => s.saleId === selectedSale.value.saleId)
      if (updatedSale) {
        selectedSale.value.status = updatedSale.status
      }
      cancelEdit()
    } catch (error) {
      console.error('Error actualizando el estado:', error)
    }
  }
  const headers = [
    { title: 'ID Venta', key: 'saleId', align: 'start' },
    { title: 'Cliente', key: 'clientName', align: 'start' },
    { title: 'Fecha', key: 'date', align: 'start' },
    { title: 'Total', key: 'totalSale', align: 'end' },
    { title: 'Estado', key: 'status', align: 'center' },
    { title: 'Acciones', key: 'actions', align: 'center', sortable: false },
  ]
  const payMethods = computed(() => {
    const current = editForm.value.method
    return current && !PAYMENT_METHODS.includes(current)
      ? [current, ...PAYMENT_METHODS]
      : PAYMENT_METHODS
  })
  const paymentMethods = PAYMENT_METHODS
  const statusOptions = ['Pendiente', 'Confirmado']

  onMounted(async () => {
    // La tabla de ventas se carga sola (update:options); aquí solo las listas completas para editar
    await clientStore.getItem(1, -1)
    await productStore.getItem(1, -1)
  })

  function openEdit (sale) {
    const firstPayment = sale.payments?.[0] || {}
    editingSale.value = sale
    editForm.value = {
      clientId: sale.clientId,
      date: String(sale.date).slice(0, 10),
      status: sale.status === 'Pagado' ? 'Confirmado' : sale.status,
      paymentStatus: firstPayment.status || 'Confirmado',
      method: firstPayment.method || 'Efectivo',
      dolarValue: Number(firstPayment.dolarValue || 0),
      bsValue: Number(firstPayment.bsValue || 0),
      items: groupMovementItems(sale.productosAsociados),
    }
    editProduct.value = null
    dialogEdit.value = true
  }

  async function saveSaleEdit () {
    if (!editingSale.value || !editForm.value.clientId || editForm.value.items.length === 0) return

    editLoading.value = true
    try {
      await saleStore.editItem({
        saleId: editingSale.value.saleId,
        clientId: editForm.value.clientId,
        date: editForm.value.date,
        totalSale: editTotal(),
        status: Number(editForm.value.dolarValue || 0) >= editTotal() && editForm.value.paymentStatus === 'Confirmado'
          ? 'Pagado'
          : 'Pendiente',
        paymentStatus: editForm.value.paymentStatus,
        method: editForm.value.method,
        dolarValue: Number(editForm.value.dolarValue || 0),
        exchangeRate: dolarPrice.value || undefined,
        bsValue: Number(editForm.value.bsValue || 0),
        items: editForm.value.items.map(item => ({
          productId: item.productId,
          quantity: Number(item.quantity),
          price: Number(item.price),
        })),
      })
      dialogEdit.value = false
      dialog.value = false
      editingSale.value = null
    } catch {
    // El store ya mostró el motivo; el diálogo queda abierto para corregir
    } finally {
      editLoading.value = false
    }
  }

  async function addPayment () {
    try {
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
      await saleStore.addPayment({
        ...payment.value,
        exchangeRate: dolarPrice.value || undefined,
        currencyAmount,
        currencyToUsdRate,
      }, selectedSale.value.saleId)
      dialogPayment.value = false

      const updatedSale = saleStore.items.find(
        s => s.saleId === selectedSale.value.saleId,
      )

      if (updatedSale) {
        selectedSale.value = { ...updatedSale }
      }

      payment.value = {
        dolarValue: 0,
        bsValue: '0.00',
        method: 'Efectivo Bs',
        status: 'Confirmado',
        date: localDate(),
        currencyAmount: 0,
        currencyToUsdRate: 1,
      }
    } catch (error) {
      console.error('Error al registrar el pago:', error)
    }
  }

  function openDetail (sale) {
    selectedSale.value = sale
    dialog.value = true
  }

  // Deshacer requiere confirmación: devuelve stock y anula los pagos
  const { undoTarget, undoLoading, askUndo, confirmUndo } = useConfirmUndo(
    target => saleStore.undoSale(target.saleId),
    () => {
      dialog.value = false
      selectedSale.value = null
    },
  )

  async function loadItems ({ page, itemsPerPage, sortBy, search }) {
    loading.value = true
    clearTimeout(timeoutId)

    timeoutId = setTimeout(async () => {
      try {
        lastOptions = { page, itemsPerPage, sortBy }
        await saleStore.getItem(page, itemsPerPage, search, sortBy, showAnnulled.value)
      } catch (error) {
        console.error('Error cargando datos:', error)
      } finally {
        loading.value = false
      }
    }, 400)
  }
</script>

<template>
  <v-container class="pa-6" fluid>
    <div class="d-flex justify-space-between align-center mb-6">
      <div>
        <h1 class="text-h4 font-weight-bold">Ventas</h1>

        <p class="text-subtitle-2 text-grey">
          Historial de transacciones y detalles
        </p>
      </div>
    </div>

    <div class="d-flex align-center ga-3 mb-4">
      <v-btn-toggle
        v-model="showAnnulled"
        color="primary"
        density="comfortable"
        mandatory
        variant="outlined"
      >
        <v-btn prepend-icon="mdi-check-circle-outline" :value="false">Ventas activas</v-btn>
        <v-btn prepend-icon="mdi-cancel" :value="true">Ventas anuladas</v-btn>
      </v-btn-toggle>

      <span v-if="showAnnulled" class="text-caption text-medium-emphasis">Solo consulta: las ventas anuladas no se pueden editar ni recibir pagos.</span>
    </div>

    <v-card border class="pa-4 mb-6" elevation="0">
      <v-text-field
        v-model="search"
        autocomplete="off"
        clearable
        density="compact"
        hide-details
        label="Buscar por cliente o número de venta"
        prepend-inner-icon="mdi-magnify"
        variant="outlined"
      />
    </v-card>

    <v-card class="transparent-table" elevation="0">
      <v-data-table-server
        class="custom-table"
        density="comfortable"
        :headers="headers"
        hover
        :items="saleStore.items"
        :items-length="saleStore.itemCount"
        :items-per-page-text="`Ventas por página `"
        :loading="loading"
        :no-data-text="`No se han encontrado ventas `"
        :search="search"
        @update:options="loadItems"
      >

        <template #[`item.clientName`]="{ item }">
          <div class="d-flex align-center">
            <v-avatar class="mr-3" color="primary" size="32">
              <span class="text-caption font-weight-bold white--text">
                {{
                  item.client?.name
                    ? item.client.name.charAt(0).toUpperCase()
                    : "C"
                }}
              </span>
            </v-avatar>

            <span class="font-weight-medium">{{
              item.client?.name || "Cliente Ocasional"
            }}</span>
          </div>
        </template>

        <template #[`item.totalSale`]="{ item }">
          <span class="font-weight-bold text-subtitle-1">${{ Number(item.totalSale).toFixed(2) }}</span>
        </template>

        <template #[`item.actions`]="{ item }">
          <v-btn
            color="primary"
            density="comfortable"
            icon="mdi-eye-outline"
            variant="text"
            @click="openDetail(item)"
          />

          <v-btn
            density="comfortable"
            icon="mdi-printer"
            :loading="printingReceiptId === item.saleId"
            title="Imprimir recibo"
            variant="text"
            @click="printSaleReceipt(item)"
          />

          <v-btn
            v-if="!item.deleted"
            color="info"
            density="comfortable"
            icon="mdi-pencil"
            title="Editar venta"
            variant="text"
            @click="openEdit(item)"
          />

          <v-btn
            v-if="!item.deleted"
            color="error"
            density="comfortable"
            icon="mdi-undo-variant"
            title="Deshacer venta"
            variant="text"
            @click="askUndo(item)"
          />
        </template>
      </v-data-table-server>
    </v-card>

    <v-dialog v-model="dialog" max-width="650px" scrollable>
      <v-card v-if="selectedSale" class="pa-2" rounded="xl">
        <v-card-title class="d-flex justify-space-between align-center pa-4">
          <div>
            <span class="text-h6 font-weight-bold">Detalle de Venta #{{ selectedSale.saleId }}</span>

            <div class="text-caption text-grey">{{ selectedSale.date }}</div>
          </div>

          <v-btn icon="mdi-close" variant="text" @click="dialog = false" />
        </v-card-title>

        <v-divider />

        <v-card-text class="pa-4">
          <v-row class="mb-4 bg-grey-lighten-4 rounded-lg pa-2">
            <v-col cols="6">
              <div class="text-caption text-grey">Cliente</div>

              <div class="font-weight-medium">
                {{ selectedSale.client?.name || "N/A" }}
              </div>
            </v-col>

            <v-col cols="6">
              <div class="text-caption text-grey">Estado</div>

              <div class="font-weight-medium">
                {{ selectedSale.status || "N/A" }}
              </div>
            </v-col>
          </v-row>

          <div class="d-flex  align-center mb-3">
            <p class="text-subtitle-2 font-weight-bold mr-2">Productos Comprados</p>

            <v-btn
              class="mr-2"
              :loading="printingReceiptId === selectedSale.saleId"
              prepend-icon="mdi-printer"
              variant="tonal"
              @click="printSaleReceipt(selectedSale)"
            >
              Recibo
            </v-btn>

            <v-btn
              v-if="!selectedSale.deleted"
              class="mr-2"
              color="info"
              prepend-icon="mdi-pencil"
              variant="tonal"
              @click="openEdit(selectedSale)"
            >
              Editar venta
            </v-btn>

            <v-btn
              v-if="!selectedSale.deleted"
              color="error"
              prepend-icon="mdi-undo-variant"
              variant="tonal"
              @click="askUndo(selectedSale)"
            >
              Deshacer venta
            </v-btn>
          </div>

          <v-list class="pa-0">
            <v-list-item
              v-for="mov in selectedSale.productosAsociados"
              :key="mov.saleMid"
              class="mb-2 border rounded-lg pa-3"
            >
              <template #prepend>
                <v-avatar class="mr-3" color="grey-lighten-3" rounded="lg">
                  <v-icon color="primary">mdi-cube-outline</v-icon>
                </v-avatar>
              </template>

              <v-list-item-title class="font-weight-bold">
                {{ mov.product?.name || `Producto #${mov.productId}` }}
              </v-list-item-title>

              <v-list-item-subtitle class="text-caption">
                Cantidad: <strong>{{ mov.quantity }}</strong> | Lote consumido:
                <strong>#{{ mov.lotId }}</strong>
              </v-list-item-subtitle>

              <template #append>
                <span class="font-weight-bold text-body-2">${{ Number(mov.subTotal).toFixed(2) }}</span>
              </template>
            </v-list-item>
          </v-list>

          <v-divider class="my-4" />

          <div class="text-subtitle-2 font-weight-bold mb-3">
            Pagos Relacionados
          </div>

          <v-list class="pa-0">
            <v-list-item
              v-for="pay in selectedSale.payments"
              :key="pay.paymentId"
              class="mb-2 border rounded-lg pa-3"
            >
              <v-list-item-title class="d-flex align-center justify-space-between pt-2">
                <div class="d-flex align-center gap-2 flex-grow-1 mr-2">
                  <span>Método de Pago: <strong>{{ pay.method }}</strong> | Estado:</span>

                  <span v-if="editingPaymentId !== pay.paymentId " class="font-weight-bold ml-1">
                    {{ pay.status }}
                  </span>

                  <v-select
                    v-else
                    v-model="payment.status"
                    class="max-w-200 ml-2"
                    density="compact"
                    hide-details
                    :items="statusOptions"
                    variant="outlined"
                  />
                </div>

                <div v-if="authStore.hasRole('Administrador') && pay.status !== 'Anulado'">
                  <v-btn
                    v-if="editingPaymentId !== pay.paymentId "
                    color="primary"
                    density="comfortable"
                    icon="mdi-pencil"
                    variant="text"
                    @click="startEdit(pay)"
                  />

                  <div v-else class="d-flex align-center">
                    <v-btn
                      color="success"
                      density="comfortable"
                      icon="mdi-check"
                      variant="text"
                      @click="saveStatus(pay)"
                    />

                    <v-btn
                      color="error"
                      density="comfortable"
                      icon="mdi-close"
                      variant="text"
                      @click="cancelEdit"
                    />
                  </div>
                </div>
              </v-list-item-title>

              <v-list-item-subtitle class="text-caption pt-2">
                Cantidad Pagada: <strong>${{ pay.dolarValue }}</strong> |
                Cantidad en Bolivares: <strong>Bs.{{ pay.bsValue }}</strong>
                <span v-if="pay.exchangeRate"> | Tasa: <strong>{{ Number(pay.exchangeRate).toFixed(2) }} Bs/$</strong></span>
              </v-list-item-subtitle>

              <v-list-item-subtitle class="text-caption pt-2">
                Fecha del pago: <strong>{{ pay.date }}</strong>
              </v-list-item-subtitle>

            </v-list-item>
          </v-list>

          <v-btn
            v-if="!selectedSale.deleted"
            class="mt-4"
            color="primary"
            variant="outlined"
            @click="dialogPayment = true"
          >Agregar Pago</v-btn>

          <v-divider class="my-4" />

          <div class="d-flex justify-space-between align-center">
            <span class="text-h6 font-weight-bold">Total Venta</span>

            <span class="text-h5 font-weight-bold text-primary">${{ Number(selectedSale.totalSale).toFixed(2) }}</span>
          </div>
        </v-card-text>
      </v-card>
    </v-dialog>

    <v-dialog v-model="dialogEdit" max-width="760px" scrollable>
      <v-card v-if="editingSale" class="pa-4" title="Editar venta">
        <v-card-text>
          <v-row>
            <v-col cols="12" sm="6">
              <v-autocomplete
                v-model="editForm.clientId"
                item-title="name"
                item-value="clientId"
                :items="clientStore.items"
                label="Cliente"
                variant="solo-filled"
              />
            </v-col>

            <v-col cols="12" sm="6">
              <v-text-field v-model="editForm.date" label="Fecha" type="date" variant="solo-filled" />
            </v-col>
          </v-row>

          <div class="d-flex align-center ga-2 mb-3">
            <v-autocomplete
              v-model="editProduct"
              class="flex-grow-1"
              hide-details
              item-title="name"
              :items="productStore.items"
              label="Agregar producto"
              return-object
              variant="solo-filled"
            />
          </div>

          <v-list class="pa-0 mb-4">
            <v-list-item v-for="(item, index) in editForm.items" :key="item.productId" class="border rounded mb-2">
              <v-list-item-title>{{ item.name }}</v-list-item-title>

              <div class="d-flex align-center ga-2 mt-2">
                <v-text-field
                  v-model.number="item.quantity"
                  density="compact"
                  hide-details
                  label="Cantidad"
                  min="1"
                  type="number"
                />

                <v-text-field
                  v-model.number="item.price"
                  density="compact"
                  hide-details
                  label="Precio"
                  min="0"
                  step="0.01"
                  type="number"
                />

                <v-btn
                  color="error"
                  icon="mdi-delete-outline"
                  title="Quitar producto"
                  variant="text"
                  @click="removeEditProduct(index)"
                />
              </div>
            </v-list-item>
          </v-list>

          <v-row>
            <v-col cols="12" sm="6">
              <v-select v-model="editForm.method" :items="payMethods" label="Método de pago" variant="solo-filled" />
              <v-select v-model="editForm.paymentStatus" :items="statusOptions" label="Estado del pago" variant="solo-filled" />
            </v-col>

            <v-col cols="12" sm="6">
              <v-text-field
                v-model.number="editForm.dolarValue"
                label="Pago en USD"
                min="0"
                step="0.01"
                type="number"
                variant="solo-filled"
              />

              <v-text-field
                v-model.number="editForm.bsValue"
                label="Pago en Bs."
                min="0"
                step="0.01"
                type="number"
                variant="solo-filled"
              />
            </v-col>
          </v-row>

          <div class="text-right text-h6 font-weight-bold">Total: ${{ editTotal().toFixed(2) }}</div>
        </v-card-text>

        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="dialogEdit = false">Cancelar</v-btn>

          <v-btn
            color="primary"
            :disabled="!editForm.clientId || editForm.items.length === 0"
            :loading="editLoading"
            variant="flat"
            @click="saveSaleEdit"
          >
            Guardar cambios
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="dialogPayment" max-width="650px" scrollable>
      <v-card class="pa-6" title="Agregar Pago ">
        <v-label text="Método de Pago" />

        <v-select
          v-model="payment.method"
          :items="paymentMethods"
          variant="solo-filled"
        />

        <v-label text="Estado del Pago" />

        <v-select
          v-model="payment.status"
          :items="statusOptions"
          variant="solo-filled"
        />

        <v-label text="Fecha del Pago" />

        <v-text-field
          v-model="payment.date"
          type="date"
          variant="solo-filled"
        />

        <v-label text="Monto abonado (equivalente USD)" />

        <v-text-field
          v-model.number="payment.dolarValue"
          :disabled="foreignFxMethod"
          step="0.01"
          type="number"
          variant="solo-filled"
        />

        <v-text-field
          v-if="foreignFxMethod"
          v-model.number="payment.currencyAmount"
          :label="payment.method === 'Efectivo EUR' ? 'Monto recibido en EUR' : 'Monto recibido en cripto'"
          step="0.0001"
          type="number"
          variant="solo-filled"
        />

        <v-text-field
          v-if="foreignFxMethod"
          v-model.number="payment.currencyToUsdRate"
          :label="payment.method === 'Efectivo EUR' ? 'USD por EUR (tasa documentada)' : 'USD por unidad cripto (tasa documentada)'"
          step="0.000001"
          type="number"
          variant="solo-filled"
        />

        <v-label text="Monto Pagado en Bolivares" />

        <v-text-field
          v-model="payment.bsValue"
          step="0.01"
          type="number"
          variant="solo-filled"
          @blur="formatBsOnBlur"
          @focus="isUserTypingBs = true"
        />

        <v-alert
          v-if="localVesMethod && !dolarPrice"
          class="mt-3"
          density="compact"
          type="warning"
          variant="tonal"
        >
          No hay una tasa VES/USD disponible. No se puede registrar un pago en bolívares hasta que se cargue la tasa.
        </v-alert>

        <v-card-actions class="d-flex justify-end">
          <v-btn color="primary" variant="text" @click="dialogPayment = false">Cancelar</v-btn>

          <v-btn color="primary" :disabled="!canAddPayment" variant="outlined" @click="addPayment">Agregar Pago</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog max-width="480" :model-value="!!undoTarget" @update:model-value="value => { if (!value) undoTarget = null }">
      <v-card v-if="undoTarget" class="pa-4" title="¿Deshacer la venta?">
        <v-card-text>
          Se anulará la venta #{{ undoTarget.saleId }}: el stock vendido volverá a sus lotes y sus pagos quedarán anulados.
          Esta acción no se puede revertir.
        </v-card-text>

        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="undoTarget = null">Cancelar</v-btn>
          <v-btn color="error" :loading="undoLoading" variant="flat" @click="confirmUndo">Deshacer venta</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>
