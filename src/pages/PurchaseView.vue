<script setup>
  import { computed, onMounted, ref, watch } from 'vue'
  import { useRoute } from 'vue-router'
  import { groupMovementItems, useConfirmUndo, useDocumentEditor } from '../composables/useDocumentEditor'
  import { usePaymentConversion } from '../composables/useExchangeRate'
  import { useAuthStore } from '../stores/authStore'
  import { useExpenseGroupStore } from '../stores/expenseGroupStore'
  import { useProductStore } from '../stores/productStore'
  import { useProviderStore } from '../stores/providerStore'
  import { usePurchaseStore } from '../stores/purchaseStore'
  import { localDate } from '../utiliy/dates'
  import { formatMoney } from '../utiliy/format'
  import { PAYMENT_METHODS } from '../utiliy/paymentMethods'
  import { calculatePurchaseAllocation } from '../utiliy/purchaseExpenses'
  const authStore = useAuthStore()
  const expenseGroupStore = useExpenseGroupStore()
  const purchaseStore = usePurchaseStore()
  const productStore = useProductStore()
  const providerStore = useProviderStore()
  const loading = ref(false)
  const dialog = ref(false)
  const dialogEdit = ref(false)
  const dialogPayment = ref(false)
  const selectedPurchase = ref(null)
  const editingPurchase = ref(null)
  const editLoading = ref(false)
  const selectedEditGroup = ref(null)
  const editForm = ref({
    providerId: null,
    date: '',
    paymentStatus: 'Confirmado',
    method: 'Efectivo',
    dolarValue: 0,
    bsValue: 0,
    expenseGroupId: null,
    expenseGroupName: null,
    expenses: [],
    items: [],
  })
  const { editProduct, addEditProduct, removeEditProduct } = useDocumentEditor(editForm, {
    defaultPrice: // Costo de referencia: último costo base del proveedor
      product => product.lastBaseCost ?? product.lastCost,
  })
  const editAllocation = computed(() => calculatePurchaseAllocation(editForm.value.items, editForm.value.expenses))
  const editHasInvalidExpense = computed(() =>
    editForm.value.expenses.some(expense =>
      !String(expense.description || '').trim()
      || expense.amount === ''
      || expense.amount === null
      || !Number.isFinite(Number(expense.amount))
      || Number(expense.amount) < 0,
    ),
  )
  const canSaveEdit = computed(() =>
    !!editForm.value.providerId
    && editForm.value.items.length > 0
    && !editHasInvalidExpense.value
    && !editAllocation.value.hasExpenseMismatch,
  )
  const route = useRoute()

  const productFilter = route.query.product
  const providerFilter = route.query.provider
  let timeoutId = ''
  const payment = ref({
    dolarValue: 0,
    bsValue: 0,
    method: 'Efectivo',
    status: 'Confirmado',
    date: localDate(),
  })
  // Tasa del dólar y sincronización USD ↔ Bs del diálogo de pago
  const { dolarPrice, isUserTypingBs, formatBsOnBlur } = usePaymentConversion(payment)
  const filters = ref({
    search: '',
    product: productFilter || null,
    provider: providerFilter || null,
    // Alterna entre compras activas y anuladas (historial)
    annulled: false,
  })
  const showAnnulled = computed({
    get: () => filters.value.annulled,
    set: value => {
      filters.value.annulled = value
    },
  })
  const editingPaymentId = ref(null)

  function startEdit (pay) {
    editingPaymentId.value = pay.providerPaymentId
    payment.value.status = pay.status
  }

  function cancelEdit () {
    editingPaymentId.value = null
  }

  async function saveStatus (pay) {
    try {
      await purchaseStore.editPayment(pay.providerPaymentId, {
        status: payment.value.status,
      })

      pay.status = payment.value.status
      const updatedPurchase = purchaseStore.items.find(p => p.purchaseId === selectedPurchase.value.purchaseId)
      if (updatedPurchase) {
        selectedPurchase.value.status = updatedPurchase.status
      }
      cancelEdit()
    } catch (error) {
      console.error('Error actualizando el estado:', error)
    }
  }
  const itemsPerPage = ref(10)

  const headers = [
    { title: 'ID Compra', key: 'purchaseId', align: 'start' },
    { title: 'Proveedor', key: 'provider.name', align: 'start' },
    { title: 'Fecha', key: 'date', align: 'start' },
    { title: 'Total', key: 'totalPurchase', align: 'end' },
    { title: 'Estado', key: 'status', align: 'center' },
    { title: 'Acciones', key: 'actions', align: 'center', sortable: false },
  ]
  const payMethods = computed(() => {
    const current = editForm.value.method
    return current && !PAYMENT_METHODS.includes(current)
      ? [current, ...PAYMENT_METHODS]
      : PAYMENT_METHODS
  })
  const statusOptions = ['Pendiente', 'Confirmado']

  onMounted(async () => {
    await Promise.all([
      productStore.getItem(1, -1, null, null),
      providerStore.getItem(1, -1),
      expenseGroupStore.getItem(1, -1),
    ])
  })

  function onSelectEditGroup (group) {
    selectedEditGroup.value = group || null
    if (!group) {
      editForm.value.expenseGroupId = null
      editForm.value.expenseGroupName = null
      editForm.value.expenses = []
      return
    }
    editForm.value.expenseGroupId = group.expenseGroupId
    editForm.value.expenseGroupName = group.name
    editForm.value.expenses = (group.items || []).map(item => ({
      description: item.description,
      amount: Number(item.amount) || 0,
    }))
  }

  function addEditExpenseRow () {
    editForm.value.expenses.push({ description: '', amount: 0 })
  }

  function removeEditExpenseRow (index) {
    editForm.value.expenses.splice(index, 1)
    if (editForm.value.expenses.length === 0) {
      selectedEditGroup.value = null
      editForm.value.expenseGroupId = null
      editForm.value.expenseGroupName = null
    }
  }

  function openEdit (purchase) {
    const firstPayment = purchase.payments?.[0] || {}
    editingPurchase.value = purchase
    selectedEditGroup.value = expenseGroupStore.items.find(
      g => g.expenseGroupId === purchase.expenseGroupId,
    ) || null
    editForm.value = {
      providerId: purchase.providerId,
      date: String(purchase.date).slice(0, 10),
      paymentStatus: firstPayment.status || 'Confirmado',
      method: firstPayment.method || 'Efectivo',
      dolarValue: Number(firstPayment.dolarValue || 0),
      bsValue: Number(firstPayment.bsValue || 0),
      expenseGroupId: purchase.expenseGroupId || null,
      expenseGroupName: purchase.expenseGroupName || null,
      expenses: (purchase.expenses || []).map(expense => ({
        description: expense.description,
        amount: Number(expense.amount) || 0,
      })),
      items: groupMovementItems(purchase.movements).map(item => ({
        ...item,
        applyExpenses: item.applyExpenses !== false,
      })),
    }
    editProduct.value = null
    dialogEdit.value = true
  }

  async function savePurchaseEdit () {
    if (!editingPurchase.value || !canSaveEdit.value) return

    editLoading.value = true
    try {
      const normalizedExpenses = editForm.value.expenses.map(expense => ({
        description: expense.description.trim(),
        amount: Number(expense.amount) || 0,
      }))
      await purchaseStore.editItem({
        purchaseId: editingPurchase.value.purchaseId,
        providerId: editForm.value.providerId,
        date: editForm.value.date,
        totalPurchase: editAllocation.value.totalPurchase,
        expenseGroupId: editForm.value.expenseGroupId || null,
        expenseGroupName: editForm.value.expenseGroupName || (normalizedExpenses.length > 0 ? 'Gastos varios' : null),
        expenses: normalizedExpenses,
        paymentStatus: editForm.value.paymentStatus,
        method: editForm.value.method,
        status: editForm.value.paymentStatus,
        dolarValue: Number(editForm.value.dolarValue || 0),
        exchangeRate: dolarPrice.value || undefined,
        bsValue: Number(editForm.value.bsValue || 0),
        items: editForm.value.items.map(item => ({
          productId: item.productId,
          quantity: Number(item.quantity),
          price: Number(item.price),
          applyExpenses: item.applyExpenses !== false,
        })),
      })
      dialogEdit.value = false
      dialog.value = false
      editingPurchase.value = null
    } catch {
      // El store ya mostró el motivo; el diálogo queda abierto para corregir
    } finally {
      editLoading.value = false
    }
  }

  // Deshacer requiere confirmación: retira el stock que quede y anula los pagos
  const { undoTarget, undoLoading, askUndo, confirmUndo } = useConfirmUndo(
    target => purchaseStore.undoPurchase(target.purchaseId),
    () => {
      dialog.value = false
      selectedPurchase.value = null
    },
  )

  async function addPayment () {
    try {
      console.log(selectedPurchase.value)
      await purchaseStore.addPayment({ ...payment.value, exchangeRate: dolarPrice.value || undefined }, selectedPurchase.value)
      dialogPayment.value = false

      const updatedPurchase = purchaseStore.items.find(
        p => p.purchaseId === selectedPurchase.value.purchaseId,
      )

      if (updatedPurchase) {
        selectedPurchase.value = { ...updatedPurchase }
      }

      payment.value = {
        dolarValue: 0,
        bsValue: '0.00',
        method: 'Efectivo',
        status: 'Confirmado',
        date: localDate(),
      }
    } catch (error) {
      console.error('Error al registrar el pago:', error)
    }
  }

  function openDetail (purchase) {
    selectedPurchase.value = purchase
    dialog.value = true
  }

  async function loadItems ({ page, itemsPerPage, sortBy, search }) {
    loading.value = true
    clearTimeout(timeoutId)

    timeoutId = setTimeout(async () => {
      try {
        await purchaseStore.getItem(null, page, itemsPerPage, filters.value, sortBy)
      } catch (error) {
        console.error('Error cargando datos:', error)
      } finally {
        loading.value = false
      }
    }, 400)
  }
  watch(filters.value, async newVal => {
    await loadItems({ page: 1, itemsPerPage: itemsPerPage.value, sortBy: [], filters: newVal })
  }, { deep: true })
</script>

<template>
  <v-container class="pa-6" fluid>

    <div class="d-flex justify-space-between align-center mb-6">
      <div>
        <h1 class="text-h4 font-weight-bold">Compras</h1>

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
        <v-btn prepend-icon="mdi-check-circle-outline" :value="false">Compras activas</v-btn>
        <v-btn prepend-icon="mdi-cancel" :value="true">Compras anuladas</v-btn>
      </v-btn-toggle>

      <span v-if="showAnnulled" class="text-caption text-medium-emphasis">Solo consulta: las compras anuladas no se pueden editar ni recibir pagos.</span>
    </div>

    <v-card border class="pa-4 mb-6" elevation="0">
      <v-row>
        <v-col cols="12" md="6" sm="6">
          <v-text-field
            v-model="filters.provider"
            autocomplete="off"
            clearable
            density="compact"
            hide-details
            label="Buscar por nombre de proveedor"
            prepend-inner-icon="mdi-magnify"
            variant="outlined"
          />
        </v-col>

        <v-col cols="12" md="6" sm="6">
          <v-text-field
            v-model="filters.product"
            autocomplete="off"
            clearable
            density="compact"
            hide-details
            label="Filtrar por producto"
            prepend-inner-icon="mdi-package-variant"
            variant="outlined"
          />
        </v-col>
      </v-row>
    </v-card>

    <v-card class="transparent-table" elevation="0">
      <v-data-table-server
        class="custom-table"
        density="comfortable"
        :headers="headers"
        hover
        :items="purchaseStore.items"
        :items-length="purchaseStore.itemCount"
        :items-per-page-text="`Compras por página `"
        :loading="loading"
        :no-data-text="`No se han encontrado compras `"
        @update:options="loadItems"
      >

        <template #[`item.provider.name`]="{ item }">
          <div class="d-flex align-center">
            <v-avatar class="mr-3" color="primary" size="32">
              <span class="text-caption font-weight-bold white--text">
                {{
                  item.provider?.name
                    ? item.provider.name.charAt(0).toUpperCase()
                    : "C"
                }}
              </span>
            </v-avatar>

            <span class="font-weight-medium">{{
              item.provider?.name || "Proveedor Ocasional"
            }}</span>
          </div>
        </template>

        <template #[`item.totalPurchase`]="{ item }">
          <div>
            <span class="font-weight-bold text-subtitle-1">{{ formatMoney(item.totalPurchase) }}</span>

            <div v-if="Number(item.expensesTotal) > 0" class="text-caption text-primary">
              +{{ formatMoney(item.expensesTotal) }} gastos · Real {{ formatMoney(item.totalRealCost || (Number(item.totalPurchase) + Number(item.expensesTotal))) }}
            </div>
          </div>
        </template>

        <template #[`item.actions`]="{ item }">
          <v-hover
            v-slot="{ isHovering, props: hoverProps }"
          >

            <v-btn
              :color="isHovering ? 'primary' : undefined"
              icon="mdi-eye"
              variant="plain"
              v-bind="hoverProps"

              @click="openDetail(item)"
            />
          </v-hover>

          <v-hover
            v-slot="{ isHovering, props: hoverProps }"
          >
            <v-btn
              v-if="!item.deleted"
              v-bind="hoverProps"
              :color="isHovering ? 'primary' : undefined"
              icon="mdi-pencil"
              title="Editar compra"

              variant="plain"
              @click="openEdit(item)"
            />

          </v-hover>

          <v-hover
            v-slot="{ isHovering, props: hoverProps }"
          >
            <v-btn
              v-if="!item.deleted"
              :color="isHovering ? 'error' : undefined"
              icon="mdi-undo-variant"
              v-bind="hoverProps"
              title="Deshacer compra"

              variant="plain"
              @click="askUndo(item)"
            />

          </v-hover>

        </template>
      </v-data-table-server>
    </v-card>

    <v-dialog v-model="dialog" max-width="680px" scrollable>
      <v-card v-if="selectedPurchase" class="pa-2" rounded="xl">
        <v-card-title class="d-flex justify-space-between align-center pa-4">
          <div>
            <span class="text-h6 font-weight-bold">Detalle de Compra #{{ selectedPurchase.purchaseId }}</span>

            <div class="text-caption text-grey">{{ selectedPurchase.date }}</div>
          </div>

          <v-btn icon="mdi-close" variant="text" @click="dialog = false" />
        </v-card-title>

        <v-divider />

        <v-card-text class="pa-4">
          <v-row class="mb-4 bg-grey-lighten-4 rounded-lg pa-2">
            <v-col cols="6">
              <div class="text-caption text-grey">Proveedor</div>

              <div class="font-weight-medium">
                {{ selectedPurchase.provider?.name || "N/A" }}
              </div>
            </v-col>

            <v-col cols="6">
              <div class="text-caption text-grey">Estado</div>

              <div class="font-weight-medium">
                {{ selectedPurchase.status || "N/A" }}
              </div>
            </v-col>
          </v-row>

          <div class=" mb-3 d-flex align-center">
            <p class="text-subtitle-2 font-weight-bold mr-2 align-center"> Productos Comprados</p>

            <div class="d-flex justify-end align-center">

              <v-btn
                v-if="!selectedPurchase.deleted"
                class="mr-2"
                color="info"
                prepend-icon="mdi-pencil"
                variant="tonal"
                @click="openEdit(selectedPurchase)"
              >
                Editar compra
              </v-btn>

              <v-btn
                v-if="!selectedPurchase.deleted"
                color="error"
                prepend-icon="mdi-undo-variant"
                variant="tonal"
                @click="askUndo(selectedPurchase)"
              >
                Deshacer compra
              </v-btn>
            </div>
          </div>

          <v-list class="pa-0">
            <v-list-item
              v-for="mov in selectedPurchase.movements"
              :key="mov.purchaseMid"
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
                Cantidad: <strong>{{ mov.quantity }}</strong> | Lote:
                <strong>#{{ mov.lotId }}</strong>
              </v-list-item-subtitle>

              <v-list-item-subtitle v-if="Number(mov.expensePerUnit) > 0" class="text-caption text-primary pt-1">
                Base: {{ formatMoney(mov.unitPrice ?? (Number(mov.subTotal) / Number(mov.quantity || 1))) }}
                + {{ formatMoney(mov.expensePerUnit) }} gastos
                → <strong>Precio real: {{ formatMoney(mov.realUnitPrice ?? mov.lot?.price) }}/ud.</strong>
              </v-list-item-subtitle>

              <template #append>
                <span class="font-weight-bold text-body-2">{{ formatMoney(mov.subTotal) }}</span>
              </template>
            </v-list-item>
          </v-list>

          <template v-if="(selectedPurchase.expenses?.length || 0) > 0 || Number(selectedPurchase.expensesTotal) > 0">
            <v-divider class="my-4" />

            <div class="d-flex align-center justify-space-between mb-2">
              <div class="text-subtitle-2 font-weight-bold">
                Gastos Varios Aplicados
              </div>

              <v-chip v-if="selectedPurchase.expenseGroupName" color="primary" size="small" variant="tonal">
                {{ selectedPurchase.expenseGroupName }}
              </v-chip>
            </div>

            <v-list class="pa-0" density="compact">
              <v-list-item
                v-for="exp in selectedPurchase.expenses"
                :key="exp.purchaseExpenseId"
                class="mb-1 border rounded-lg px-3"
              >
                <v-list-item-title class="text-body-2">{{ exp.description }}</v-list-item-title>

                <template #append>
                  <span class="font-weight-medium text-body-2">{{ formatMoney(exp.amount) }}</span>
                </template>
              </v-list-item>
            </v-list>
          </template>

          <v-divider class="my-4" />

          <div class="text-subtitle-2 font-weight-bold mb-3">
            Pagos Relacionados
          </div>

          <v-list class="pa-0">
            <v-list-item
              v-for="pay in selectedPurchase.payments"
              :key="pay.providerPaymentId"
              class="mb-2 border rounded-lg pa-3"
            >
              <v-list-item-title class="d-flex align-center justify-space-between pt-2">
                <div class="d-flex align-center gap-2 flex-grow-1 mr-2">
                  <span>Método de Pago: <strong>{{ pay.method }}</strong> | Estado:</span>

                  <span v-if="editingPaymentId !== pay.providerPaymentId" class="font-weight-bold ml-1">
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
                    v-if="editingPaymentId !== pay.providerPaymentId"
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
            v-if="!selectedPurchase.deleted"
            class="mt-4"
            color="primary"
            variant="outlined"
            @click="dialogPayment = true"
          >Agregar Pago</v-btn>

          <v-divider class="my-4" />

          <div class="d-flex justify-space-between align-center">
            <span class="text-h6 font-weight-bold">Total Proveedor</span>

            <span class="text-h5 font-weight-bold text-primary">{{ formatMoney(selectedPurchase.totalPurchase) }}</span>
          </div>

          <template v-if="Number(selectedPurchase.expensesTotal) > 0">
            <div class="d-flex justify-space-between align-center mt-1 text-body-2">
              <span>Gastos varios</span>
              <span class="font-weight-medium">{{ formatMoney(selectedPurchase.expensesTotal) }}</span>
            </div>

            <div class="d-flex justify-space-between align-center mt-1 text-subtitle-1 font-weight-bold">
              <span>Costo Total Real</span>
              <span class="text-success">{{ formatMoney(selectedPurchase.totalRealCost || (Number(selectedPurchase.totalPurchase) + Number(selectedPurchase.expensesTotal))) }}</span>
            </div>
          </template>
        </v-card-text>
      </v-card>
    </v-dialog>

    <v-dialog v-model="dialogEdit" max-width="800px" scrollable>
      <v-card v-if="editingPurchase" class="pa-4" title="Editar compra">
        <v-card-text>
          <v-row>
            <v-col cols="12" sm="6">
              <v-autocomplete
                v-model="editForm.providerId"
                item-title="name"
                item-value="providerId"
                :items="providerStore.items"
                label="Proveedor"
                variant="solo-filled"
              />
            </v-col>

            <v-col cols="12" sm="6">
              <v-text-field v-model="editForm.date" label="Fecha" type="date" variant="solo-filled" />
            </v-col>
          </v-row>

          <v-sheet border class="pa-3 mb-4 rounded-lg">
            <div class="d-flex align-center justify-space-between mb-2">
              <span class="text-subtitle-2 font-weight-bold">Gastos varios</span>

              <v-btn
                color="primary"
                prepend-icon="mdi-plus"
                size="small"
                variant="tonal"
                @click="addEditExpenseRow"
              >
                Agregar gasto
              </v-btn>
            </div>

            <v-autocomplete
              autocomplete="off"
              clearable
              density="compact"
              hide-details
              item-title="name"
              :items="expenseGroupStore.items"
              label="Cargar grupo de gastos (opcional)"
              :model-value="selectedEditGroup"
              return-object
              variant="solo-filled"
              @update:model-value="onSelectEditGroup"
            >
              <template #item="{ props: itemProps, item }">
                <v-list-item
                  v-bind="itemProps"
                  :subtitle="`${(item?.raw ?? item)?.items?.length || 0} gastos · Total ${formatMoney((item?.raw ?? item)?.totalAmount)}`"
                />
              </template>
            </v-autocomplete>

            <div v-if="editForm.expenses.length > 0" class="mt-3">
              <div
                v-for="(expense, idx) in editForm.expenses"
                :key="idx"
                class="d-flex align-center ga-2 mb-2"
              >
                <v-text-field
                  v-model="expense.description"
                  class="flex-grow-1"
                  density="compact"
                  hide-details
                  label="Concepto"
                  variant="solo-filled"
                />

                <div style="width: 130px;">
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
                </div>

                <v-btn
                  color="error"
                  icon="mdi-delete-outline"
                  size="small"
                  variant="text"
                  @click="removeEditExpenseRow(idx)"
                />
              </div>

              <v-alert
                v-if="editAllocation.hasExpenseMismatch"
                density="compact"
                type="warning"
                variant="tonal"
              >
                Marca al menos un producto para prorratear los gastos varios.
              </v-alert>

              <div v-else-if="editAllocation.expensesTotal > 0" class="text-caption text-primary font-weight-bold">
                {{ formatMoney(editAllocation.expensesTotal) }} ÷ {{ editAllocation.eligibleUnits }} uds. = +{{ formatMoney(editAllocation.unitExpense) }} / unidad
              </div>
            </div>
          </v-sheet>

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

            <v-btn color="primary" icon="mdi-plus" title="Agregar producto" @click="addEditProduct" />
          </div>

          <v-list class="pa-0 mb-4">
            <v-list-item v-for="(item, index) in editForm.items" :key="item.productId" class="border rounded mb-2">
              <v-list-item-title class="d-flex align-center justify-space-between">
                <span>{{ item.name }}</span>

                <span v-if="editAllocation.items[index]?.expensePerUnit > 0" class="text-caption text-primary font-weight-bold">
                  Real: {{ formatMoney(editAllocation.items[index].realUnitPrice) }}/ud.
                </span>
              </v-list-item-title>

              <div class="d-flex align-center flex-wrap ga-2 mt-2">
                <v-text-field
                  v-model.number="item.quantity"
                  density="compact"
                  hide-details
                  label="Cantidad"
                  min="1"
                  style="max-width: 110px;"
                  type="number"
                />

                <v-text-field
                  v-model.number="item.price"
                  density="compact"
                  hide-details
                  label="Costo proveedor"
                  min="0"
                  step="0.01"
                  style="max-width: 150px;"
                  type="number"
                />

                <v-checkbox
                  v-if="editAllocation.expensesTotal > 0"
                  v-model="item.applyExpenses"
                  color="primary"
                  density="compact"
                  hide-details
                  label="Aplicar gastos"
                />

                <v-spacer />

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

          <div class="text-right">
            <div class="text-h6 font-weight-bold">Total Proveedor: {{ formatMoney(editAllocation.totalPurchase) }}</div>

            <div v-if="editAllocation.expensesTotal > 0" class="text-body-2 text-primary font-weight-medium">
              Gastos varios: {{ formatMoney(editAllocation.expensesTotal) }} · Costo Total Real: {{ formatMoney(editAllocation.totalRealCost) }}
            </div>
          </div>
        </v-card-text>

        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="dialogEdit = false">Cancelar</v-btn>

          <v-btn color="primary" :disabled="!canSaveEdit" :loading="editLoading" @click="savePurchaseEdit">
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
          :items="payMethods"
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

        <v-label text="Monto Pagado" />

        <v-text-field
          v-model.number="payment.dolarValue"
          step="0.01"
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

        <v-card-actions class="d-flex justify-end">
          <v-btn color="primary" variant="text" @click="dialogPayment = false">Cancelar</v-btn>

          <v-btn color="primary" variant="outlined" @click="addPayment">Agregar Pago</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog max-width="480" :model-value="!!undoTarget" @update:model-value="value => { if (!value) undoTarget = null }">
      <v-card v-if="undoTarget" class="pa-4" title="¿Deshacer la compra?">
        <v-card-text>
          Se anulará la compra #{{ undoTarget.purchaseId }}: se retirarán del inventario las unidades que queden de sus lotes y sus pagos quedarán anulados.
          Esta acción no se puede revertir.
        </v-card-text>

        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="undoTarget = null">Cancelar</v-btn>
          <v-btn color="error" :loading="undoLoading" variant="flat" @click="confirmUndo">Deshacer compra</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>
