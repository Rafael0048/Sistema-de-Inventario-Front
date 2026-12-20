<script setup>
  import { computed, onMounted, ref, watch } from 'vue'
  import { usePaymentConversion } from '@/composables/useExchangeRate'
  import { OPERATING_EXPENSE_CATEGORIES, useCashStore } from '@/stores/cashStore'
  import { localDate } from '@/utiliy/dates'
  import { formatDate, formatMoney } from '@/utiliy/format'
  import { PAYMENT_METHODS } from '@/utiliy/paymentMethods'

  const cashStore = useCashStore()
  const tab = ref('cash')
  const actionLoading = ref(false)

  // Apertura de caja
  const openForm = ref({
    openingUsd: 0,
    openingVes: 0,
    notes: '',
  })

  // Cierre de caja
  const closeDialog = ref(false)
  const closeForm = ref({
    countedUsd: 0,
    countedVes: 0,
    notes: '',
  })
  const differenceUsd = computed(() => {
    const expected = Number(cashStore.activeSummary?.expectedUsd || 0)
    return Math.round(((Number(closeForm.value.countedUsd) || 0) - expected) * 100) / 100
  })
  const differenceVes = computed(() => {
    const expected = Number(cashStore.activeSummary?.expectedVes || 0)
    return Math.round(((Number(closeForm.value.countedVes) || 0) - expected) * 100) / 100
  })
  const hasNegativeExpected = computed(() => {
    const expectedUsd = Number(cashStore.activeSummary?.expectedUsd || 0)
    const expectedVes = Number(cashStore.activeSummary?.expectedVes || 0)
    return expectedUsd < 0 || expectedVes < 0
  })

  // Movimiento manual (Ingreso / Retiro)
  const movementDialog = ref(false)
  const movementForm = ref({
    type: 'RETIRO',
    method: 'Efectivo USD',
    dolarValue: 0,
    bsValue: 0,
    motive: '',
  })
  const movementConv = usePaymentConversion(movementForm)

  // Gastos operativos
  const expenseDialog = ref(false)
  const editingExpenseId = ref(null)
  const deleteTarget = ref(null)
  const expenseLoading = ref(false)
  const expenseFilters = ref({
    startDate: null,
    endDate: null,
    category: null,
    search: '',
  })
  const expenseForm = ref({
    category: OPERATING_EXPENSE_CATEGORIES[0],
    description: '',
    method: 'Efectivo USD',
    dolarValue: 0,
    bsValue: 0,
    date: localDate(),
  })
  const expenseConv = usePaymentConversion(expenseForm)

  const expenseHeaders = [
    { title: 'Fecha', key: 'date', align: 'start' },
    { title: 'Categoría', key: 'category', align: 'start' },
    { title: 'Descripción', key: 'description', align: 'start' },
    { title: 'Método', key: 'method', align: 'start' },
    { title: 'USD', key: 'dolarValue', align: 'end' },
    { title: 'Bs.', key: 'bsValue', align: 'end' },
    { title: 'Usuario', key: 'user.userName', align: 'start' },
    { title: 'Acciones', key: 'actions', align: 'center', sortable: false },
  ]

  const sessionHeaders = [
    { title: 'Sesión', key: 'sessionId', align: 'start' },
    { title: 'Apertura', key: 'openedAt', align: 'start' },
    { title: 'Cierre', key: 'closedAt', align: 'start' },
    { title: 'Esperado USD', key: 'expectedUsd', align: 'end' },
    { title: 'Contado USD', key: 'countedUsd', align: 'end' },
    { title: 'Dif. USD', key: 'differenceUsd', align: 'center' },
    { title: 'Esperado Bs.', key: 'expectedVes', align: 'end' },
    { title: 'Dif. Bs.', key: 'differenceVes', align: 'center' },
    { title: 'Estado', key: 'status', align: 'center' },
  ]

  let expenseTimer = null

  onMounted(async () => {
    await Promise.all([
      cashStore.getActiveSession(),
      cashStore.getSessions(1, 10),
    ])
  })

  async function handleOpenCash () {
    actionLoading.value = true
    try {
      await cashStore.openSession({
        openingUsd: Number(openForm.value.openingUsd) || 0,
        openingVes: Number(openForm.value.openingVes) || 0,
        notes: openForm.value.notes,
      })
      openForm.value = { openingUsd: 0, openingVes: 0, notes: '' }
      await cashStore.getSessions(1, 10)
    } catch {
      // El store mostró la alerta
    } finally {
      actionLoading.value = false
    }
  }

  function openCloseDialog () {
    closeForm.value = {
      countedUsd: Math.max(0, Number(cashStore.activeSummary?.expectedUsd || 0)),
      countedVes: Math.max(0, Number(cashStore.activeSummary?.expectedVes || 0)),
      notes: cashStore.activeSession?.notes || '',
    }
    closeDialog.value = true
  }

  async function handleCloseCash () {
    if (!cashStore.activeSession) return
    actionLoading.value = true
    try {
      await cashStore.closeSession(cashStore.activeSession.sessionId, {
        countedUsd: Number(closeForm.value.countedUsd) || 0,
        countedVes: Number(closeForm.value.countedVes) || 0,
        notes: closeForm.value.notes,
      })
      closeDialog.value = false
      await cashStore.getSessions(1, 10)
    } catch {
      // El store mostró la alerta
    } finally {
      actionLoading.value = false
    }
  }

  function openMovementDialog (type = 'RETIRO') {
    movementForm.value = {
      type,
      method: 'Efectivo USD',
      dolarValue: 0,
      bsValue: 0,
      motive: '',
    }
    movementDialog.value = true
  }

  async function handleSaveMovement () {
    if (!movementForm.value.motive.trim() || !(Number(movementForm.value.dolarValue) > 0)) return
    actionLoading.value = true
    try {
      await cashStore.addMovement({
        type: movementForm.value.type,
        method: movementForm.value.method,
        dolarValue: Number(movementForm.value.dolarValue),
        bsValue: Number(movementForm.value.bsValue) || 0,
        exchangeRate: movementConv.dolarPrice.value || undefined,
        motive: movementForm.value.motive.trim(),
      })
      movementDialog.value = false
    } catch {
      // El store mostró la alerta
    } finally {
      actionLoading.value = false
    }
  }

  function openNewExpenseDialog () {
    editingExpenseId.value = null
    expenseForm.value = {
      category: OPERATING_EXPENSE_CATEGORIES[0],
      description: '',
      method: 'Efectivo USD',
      dolarValue: 0,
      bsValue: 0,
      date: localDate(),
    }
    expenseDialog.value = true
  }

  function openEditExpenseDialog (expense) {
    editingExpenseId.value = expense.expenseId
    expenseForm.value = {
      category: expense.category,
      description: expense.description,
      method: expense.method,
      dolarValue: Number(expense.dolarValue) || 0,
      bsValue: Number(expense.bsValue) || 0,
      date: String(expense.date).slice(0, 10),
    }
    expenseDialog.value = true
  }

  async function handleSaveExpense () {
    if (!expenseForm.value.description.trim() || !(Number(expenseForm.value.dolarValue) > 0)) return
    actionLoading.value = true
    try {
      const payload = {
        category: expenseForm.value.category,
        description: expenseForm.value.description.trim(),
        method: expenseForm.value.method,
        dolarValue: Number(expenseForm.value.dolarValue),
        bsValue: Number(expenseForm.value.bsValue) || 0,
        exchangeRate: expenseConv.dolarPrice.value || undefined,
        date: expenseForm.value.date,
      }
      await (editingExpenseId.value ? cashStore.editOperatingExpense({ expenseId: editingExpenseId.value, ...payload }) : cashStore.addOperatingExpense(payload))
      expenseDialog.value = false
    } catch {
      // El store mostró la alerta
    } finally {
      actionLoading.value = false
    }
  }

  async function confirmDeleteExpense () {
    if (!deleteTarget.value) return
    actionLoading.value = true
    try {
      await cashStore.deleteOperatingExpense(deleteTarget.value)
      deleteTarget.value = null
    } catch {
      // El store mostró la alerta
    } finally {
      actionLoading.value = false
    }
  }

  async function loadExpenses ({ page, itemsPerPage }) {
    expenseLoading.value = true
    clearTimeout(expenseTimer)
    expenseTimer = setTimeout(async () => {
      try {
        await cashStore.getOperatingExpenses(page, itemsPerPage, expenseFilters.value)
      } finally {
        expenseLoading.value = false
      }
    }, 300)
  }

  async function loadSessions ({ page, itemsPerPage }) {
    await cashStore.getSessions(page, itemsPerPage)
  }

  watch(expenseFilters, () => {
    loadExpenses({ page: 1, itemsPerPage: 10 })
  }, { deep: true })

  function formatDateTime (val) {
    if (!val) return '—'
    return new Date(val).toLocaleString('es-VE', { dateStyle: 'short', timeStyle: 'short' })
  }
</script>

<template>
  <v-container class="pa-6" fluid>
    <div class="d-flex justify-space-between align-center flex-wrap ga-3 mb-4">
      <div>
        <h1 class="text-h4 font-weight-bold">Caja y Gastos Operativos</h1>

        <p class="text-subtitle-2 text-medium-emphasis">
          Control de apertura/cierre de caja diaria, ingresos/retiros manuales y gastos operativos del negocio.
        </p>
      </div>

      <div class="d-flex ga-2">
        <v-btn
          color="primary"
          prepend-icon="mdi-cash-minus"
          variant="tonal"
          @click="openNewExpenseDialog"
        >
          Registrar gasto operativo
        </v-btn>

        <v-btn
          prepend-icon="mdi-refresh"
          variant="outlined"
          @click="cashStore.getActiveSession"
        >
          Actualizar
        </v-btn>
      </div>
    </div>

    <v-tabs v-model="tab" class="mb-4" color="primary">
      <v-tab prepend-icon="mdi-point-of-sale" value="cash">Caja del Día</v-tab>
      <v-tab prepend-icon="mdi-receipt-text-outline" value="expenses">Gastos Operativos</v-tab>
      <v-tab prepend-icon="mdi-history" value="history">Historial de Cierres</v-tab>
    </v-tabs>

    <v-window v-model="tab">
      <!-- TAB 1: CAJA DEL DÍA -->
      <v-window-item value="cash">
        <v-card
          v-if="!cashStore.activeSession"
          border
          class="pa-6 mx-auto"
          elevation="1"
          max-width="580"
          rounded="lg"
        >
          <div class="d-flex align-center ga-3 mb-4">
            <v-avatar color="primary" size="44" variant="tonal">
              <v-icon>mdi-lock-open-outline</v-icon>
            </v-avatar>

            <div>
              <h2 class="text-h6 font-weight-bold">Abrir Caja</h2>

              <div class="text-caption text-medium-emphasis">
                No hay una sesión de caja abierta. Ingresa el saldo inicial para comenzar el día.
              </div>
            </div>
          </div>

          <v-row dense>
            <v-col cols="12" sm="6">
              <v-text-field
                v-model.number="openForm.openingUsd"
                label="Saldo inicial (USD)"
                min="0"
                prefix="$"
                step="0.01"
                type="number"
                variant="solo-filled"
              />
            </v-col>

            <v-col cols="12" sm="6">
              <v-text-field
                v-model.number="openForm.openingVes"
                label="Saldo inicial (Bs.)"
                min="0"
                prefix="Bs."
                step="0.01"
                type="number"
                variant="solo-filled"
              />
            </v-col>

            <v-col cols="12">
              <v-text-field
                v-model="openForm.notes"
                label="Observaciones (opcional)"
                placeholder="Ej. Turno mañana"
                variant="solo-filled"
              />
            </v-col>
          </v-row>

          <v-btn
            block
            color="primary"
            :loading="actionLoading"
            prepend-icon="mdi-lock-open-check"
            size="large"
            @click="handleOpenCash"
          >
            Abrir Caja
          </v-btn>
        </v-card>

        <template v-else>
          <v-card border class="pa-4 mb-4" elevation="0" rounded="lg">
            <div class="d-flex justify-space-between align-center flex-wrap ga-3">
              <div>
                <div class="d-flex align-center ga-2">
                  <v-chip color="success" size="small" variant="tonal">Caja Abierta #{{ cashStore.activeSession.sessionId }}</v-chip>

                  <span class="text-caption text-medium-emphasis">
                    Abierta por <strong>{{ cashStore.activeSession.opener?.userName || 'Admin' }}</strong>
                    el {{ formatDateTime(cashStore.activeSession.openedAt) }}
                  </span>
                </div>

                <div v-if="cashStore.activeSession.notes" class="text-caption text-medium-emphasis mt-1">
                  {{ cashStore.activeSession.notes }}
                </div>
              </div>

              <div class="d-flex flex-wrap ga-2">
                <v-btn
                  color="success"
                  prepend-icon="mdi-cash-plus"
                  variant="tonal"
                  @click="openMovementDialog('INGRESO')"
                >
                  Ingreso manual
                </v-btn>

                <v-btn
                  color="warning"
                  prepend-icon="mdi-cash-remove"
                  variant="tonal"
                  @click="openMovementDialog('RETIRO')"
                >
                  Retiro de caja
                </v-btn>

                <v-btn
                  color="error"
                  prepend-icon="mdi-lock-check"
                  variant="flat"
                  @click="openCloseDialog"
                >
                  Cerrar Caja
                </v-btn>
              </div>
            </div>
          </v-card>

          <v-row class="mb-4" dense>
            <v-col cols="12" md="3" sm="6">
              <v-card border class="pa-4 h-100" elevation="0">
                <div class="text-caption text-medium-emphasis">Saldo esperado (USD / Divisas)</div>

                <div class="text-h5 font-weight-bold text-primary">
                  {{ formatMoney(cashStore.activeSummary?.expectedUsd) }}
                </div>

                <div class="text-caption text-medium-emphasis">
                  Apertura: {{ formatMoney(cashStore.activeSummary?.openingUsd) }}
                </div>
              </v-card>
            </v-col>

            <v-col cols="12" md="3" sm="6">
              <v-card border class="pa-4 h-100" elevation="0">
                <div class="text-caption text-medium-emphasis">Saldo esperado (Bs.)</div>

                <div class="text-h5 font-weight-bold text-primary">
                  {{ formatMoney(cashStore.activeSummary?.expectedVes, 'Bs. ') }}
                </div>

                <div class="text-caption text-medium-emphasis">
                  Apertura: {{ formatMoney(cashStore.activeSummary?.openingVes, 'Bs. ') }}
                </div>
              </v-card>
            </v-col>

            <v-col cols="12" md="3" sm="6">
              <v-card border class="pa-4 h-100" elevation="0">
                <div class="text-caption text-medium-emphasis">Entradas totales</div>

                <div class="text-h5 font-weight-bold text-success">
                  {{ formatMoney(cashStore.activeSummary?.totalInflowsUsd) }}
                </div>

                <div class="text-caption text-medium-emphasis">
                  Ventas {{ formatMoney(cashStore.activeSummary?.salesTotalUsd) }} · Manuales {{ formatMoney(cashStore.activeSummary?.manualInflowsUsd) }}
                </div>
              </v-card>
            </v-col>

            <v-col cols="12" md="3" sm="6">
              <v-card border class="pa-4 h-100" elevation="0">
                <div class="text-caption text-medium-emphasis">Salidas totales</div>

                <div class="text-h5 font-weight-bold text-error">
                  {{ formatMoney(cashStore.activeSummary?.totalOutflowsUsd) }}
                </div>

                <div class="text-caption text-medium-emphasis">
                  Prov. {{ formatMoney(cashStore.activeSummary?.providerPaymentsTotalUsd) }} · Gastos {{ formatMoney(cashStore.activeSummary?.operatingExpensesTotalUsd) }} · Retiros {{ formatMoney(cashStore.activeSummary?.manualOutflowsUsd) }}
                </div>
              </v-card>
            </v-col>
          </v-row>

          <v-row>
            <v-col cols="12" lg="7">
              <v-card border class="pa-4 h-100" elevation="0" rounded="lg">
                <div class="text-subtitle-1 font-weight-bold mb-3">Arqueo por Método de Pago</div>

                <v-table density="compact">
                  <thead>
                    <tr>
                      <th>Método</th>
                      <th>Moneda</th>
                      <th class="text-end">Entradas</th>
                      <th class="text-end">Salidas</th>
                      <th class="text-end">Neto</th>
                    </tr>
                  </thead>

                  <tbody>
                    <tr v-for="row in cashStore.activeSummary?.byMethod || []" :key="row.method">
                      <td class="font-weight-medium">{{ row.method }}</td>

                      <td>
                        <v-chip size="x-small" variant="tonal">{{ row.currency }}</v-chip>
                      </td>

                      <td class="text-end text-success">
                        {{ row.currency === 'VES' ? formatMoney(row.inflowsVes, 'Bs. ') : formatMoney(row.inflowsUsd) }}
                      </td>

                      <td class="text-end text-error">
                        {{ row.currency === 'VES' ? formatMoney(row.outflowsVes, 'Bs. ') : formatMoney(row.outflowsUsd) }}
                      </td>

                      <td class="text-end font-weight-bold">
                        {{ row.currency === 'VES' ? formatMoney(row.netVes, 'Bs. ') : formatMoney(row.netUsd) }}
                      </td>
                    </tr>

                    <tr v-if="(cashStore.activeSummary?.byMethod || []).length === 0">
                      <td class="text-center text-medium-emphasis py-4" colspan="5">
                        Aún no hay movimientos registrados en esta sesión.
                      </td>
                    </tr>
                  </tbody>
                </v-table>
              </v-card>
            </v-col>

            <v-col cols="12" lg="5">
              <v-card border class="pa-4 h-100" elevation="0" rounded="lg">
                <div class="text-subtitle-1 font-weight-bold mb-3">Ingresos y Retiros Manuales</div>

                <v-list v-if="cashStore.activeMovements.length > 0" class="pa-0" density="compact">
                  <v-list-item
                    v-for="mov in cashStore.activeMovements"
                    :key="mov.cashMovementId"
                    class="border rounded mb-2"
                  >
                    <template #prepend>
                      <v-icon :color="mov.type === 'INGRESO' ? 'success' : 'warning'">
                        {{ mov.type === 'INGRESO' ? 'mdi-arrow-down-circle' : 'mdi-arrow-up-circle' }}
                      </v-icon>
                    </template>

                    <v-list-item-title class="font-weight-medium">{{ mov.motive }}</v-list-item-title>

                    <v-list-item-subtitle class="text-caption">
                      {{ mov.method }} · {{ mov.user?.userName || 'Admin' }}
                    </v-list-item-subtitle>

                    <template #append>
                      <span :class="mov.type === 'INGRESO' ? 'text-success font-weight-bold' : 'text-error font-weight-bold'">
                        {{ mov.type === 'INGRESO' ? '+' : '-' }}{{ formatMoney(mov.dolarValue) }}
                      </span>
                    </template>
                  </v-list-item>
                </v-list>

                <div v-else class="text-center text-medium-emphasis py-6">
                  Sin ingresos o retiros manuales en esta sesión.
                </div>
              </v-card>
            </v-col>
          </v-row>
        </template>
      </v-window-item>

      <!-- TAB 2: GASTOS OPERATIVOS -->
      <v-window-item value="expenses">
        <v-card border class="pa-4 mb-4" elevation="0">
          <v-row align="center" dense>
            <v-col cols="12" md="3" sm="6">
              <v-text-field
                v-model="expenseFilters.startDate"
                clearable
                density="compact"
                hide-details
                label="Desde"
                type="date"
                variant="solo-filled"
              />
            </v-col>

            <v-col cols="12" md="3" sm="6">
              <v-text-field
                v-model="expenseFilters.endDate"
                clearable
                density="compact"
                hide-details
                label="Hasta"
                type="date"
                variant="solo-filled"
              />
            </v-col>

            <v-col cols="12" md="3" sm="6">
              <v-select
                v-model="expenseFilters.category"
                clearable
                density="compact"
                hide-details
                :items="OPERATING_EXPENSE_CATEGORIES"
                label="Categoría"
                variant="solo-filled"
              />
            </v-col>

            <v-col cols="12" md="3" sm="6">
              <v-text-field
                v-model="expenseFilters.search"
                clearable
                density="compact"
                hide-details
                label="Buscar descripción"
                prepend-inner-icon="mdi-magnify"
                variant="solo-filled"
              />
            </v-col>
          </v-row>
        </v-card>

        <v-row class="mb-4" dense>
          <v-col cols="12" md="4">
            <v-card border class="pa-3" elevation="0">
              <div class="text-caption text-medium-emphasis">Total Gastos Operativos (USD)</div>

              <div class="text-h6 font-weight-bold text-error">
                {{ formatMoney(cashStore.expensesTotals.totalUsd) }}
              </div>
            </v-card>
          </v-col>

          <v-col cols="12" md="4">
            <v-card border class="pa-3" elevation="0">
              <div class="text-caption text-medium-emphasis">Total en Bolívares</div>

              <div class="text-h6 font-weight-bold">
                {{ formatMoney(cashStore.expensesTotals.totalBs, 'Bs. ') }}
              </div>
            </v-card>
          </v-col>

          <v-col cols="12" md="4">
            <v-card border class="pa-3" elevation="0">
              <div class="text-caption text-medium-emphasis">Registros</div>
              <div class="text-h6 font-weight-bold">{{ cashStore.expensesCount }}</div>
            </v-card>
          </v-col>
        </v-row>

        <v-card class="transparent-table" elevation="0">
          <v-data-table-server
            class="custom-table"
            density="comfortable"
            :headers="expenseHeaders"
            hover
            :items="cashStore.expenses"
            :items-length="cashStore.expensesCount"
            items-per-page-text="Gastos por página"
            :loading="expenseLoading"
            no-data-text="No hay gastos operativos registrados"
            @update:options="loadExpenses"
          >
            <template #[`item.date`]="{ item }">
              {{ formatDate(item.date) }}
            </template>

            <template #[`item.category`]="{ item }">
              <v-chip color="primary" size="small" variant="tonal">{{ item.category }}</v-chip>
            </template>

            <template #[`item.dolarValue`]="{ item }">
              <span class="font-weight-bold text-error">{{ formatMoney(item.dolarValue) }}</span>
            </template>

            <template #[`item.bsValue`]="{ item }">
              {{ formatMoney(item.bsValue, 'Bs. ') }}
            </template>

            <template #[`item.actions`]="{ item }">
              <v-btn
                color="primary"
                icon="mdi-pencil"
                size="small"
                title="Editar"
                variant="text"
                @click="openEditExpenseDialog(item)"
              />

              <v-btn
                color="error"
                icon="mdi-delete-outline"
                size="small"
                title="Eliminar"
                variant="text"
                @click="deleteTarget = item"
              />
            </template>
          </v-data-table-server>
        </v-card>
      </v-window-item>

      <!-- TAB 3: HISTORIAL DE CIERRES -->
      <v-window-item value="history">
        <v-card class="transparent-table" elevation="0">
          <v-data-table-server
            class="custom-table"
            density="comfortable"
            :headers="sessionHeaders"
            hover
            :items="cashStore.sessions"
            :items-length="cashStore.sessionsCount"
            items-per-page-text="Cierres por página"
            no-data-text="No hay sesiones de caja registradas"
            @update:options="loadSessions"
          >
            <template #[`item.sessionId`]="{ item }">
              #{{ item.sessionId }}
            </template>

            <template #[`item.openedAt`]="{ item }">
              <div>{{ formatDateTime(item.openedAt) }}</div>
              <div class="text-caption text-medium-emphasis">{{ item.opener?.userName || 'Admin' }}</div>
            </template>

            <template #[`item.closedAt`]="{ item }">
              <div>{{ formatDateTime(item.closedAt) }}</div>
              <div v-if="item.closer" class="text-caption text-medium-emphasis">{{ item.closer.userName }}</div>
            </template>

            <template #[`item.expectedUsd`]="{ item }">
              {{ formatMoney(item.expectedUsd) }}
            </template>

            <template #[`item.countedUsd`]="{ item }">
              {{ formatMoney(item.countedUsd) }}
            </template>

            <template #[`item.differenceUsd`]="{ item }">
              <v-chip
                v-if="item.differenceUsd !== null && item.differenceUsd !== undefined"
                :color="Number(item.differenceUsd) === 0 ? 'success' : (Number(item.differenceUsd) < 0 ? 'error' : 'warning')"
                size="small"
                variant="tonal"
              >
                {{ formatMoney(item.differenceUsd) }}
              </v-chip>

              <span v-else>—</span>
            </template>

            <template #[`item.expectedVes`]="{ item }">
              {{ formatMoney(item.expectedVes, 'Bs. ') }}
            </template>

            <template #[`item.differenceVes`]="{ item }">
              <v-chip
                v-if="item.differenceVes !== null && item.differenceVes !== undefined"
                :color="Number(item.differenceVes) === 0 ? 'success' : (Number(item.differenceVes) < 0 ? 'error' : 'warning')"
                size="small"
                variant="tonal"
              >
                {{ formatMoney(item.differenceVes, 'Bs. ') }}
              </v-chip>

              <span v-else>—</span>
            </template>

            <template #[`item.status`]="{ item }">
              <v-chip :color="item.status === 'Abierta' ? 'success' : 'secondary'" size="small" variant="tonal">
                {{ item.status }}
              </v-chip>
            </template>
          </v-data-table-server>
        </v-card>
      </v-window-item>
    </v-window>

    <!-- DIALOGO: CERRAR CAJA -->
    <v-dialog v-model="closeDialog" max-width="520">
      <v-card class="pa-4" title="Cerrar Caja">
        <v-card-text>
          <v-alert
            v-if="hasNegativeExpected"
            class="mb-3"
            density="compact"
            type="warning"
            variant="tonal"
          >
            El saldo esperado es negativo (los egresos o pagos a proveedores superan el fondo de caja). El monto contado físico debe ser mayor o igual a 0; si los fondos provinieron de fuera de caja, registra primero un ingreso manual.
          </v-alert>

          <v-row dense>
            <v-col cols="12" sm="6">
              <v-text-field
                v-model.number="closeForm.countedUsd"
                :hint="`Esperado: ${formatMoney(cashStore.activeSummary?.expectedUsd)}`"
                label="Contado (USD)"
                min="0"
                persistent-hint
                prefix="$"
                :rules="[v => Number(v) >= 0 || 'Debe ser mayor o igual a 0']"
                step="0.01"
                type="number"
                variant="solo-filled"
              />
            </v-col>

            <v-col cols="12" sm="6">
              <v-text-field
                v-model.number="closeForm.countedVes"
                :hint="`Esperado: ${formatMoney(cashStore.activeSummary?.expectedVes, 'Bs. ')}`"
                label="Contado (Bs.)"
                min="0"
                persistent-hint
                prefix="Bs."
                :rules="[v => Number(v) >= 0 || 'Debe ser mayor o igual a 0']"
                step="0.01"
                type="number"
                variant="solo-filled"
              />
            </v-col>
          </v-row>

          <v-alert
            class="my-3"
            density="compact"
            :type="differenceUsd === 0 && differenceVes === 0 ? 'success' : 'warning'"
            variant="tonal"
          >
            Diferencia USD: <strong>{{ formatMoney(differenceUsd) }}</strong> ·
            Diferencia Bs.: <strong>{{ formatMoney(differenceVes, 'Bs. ') }}</strong>
          </v-alert>

          <v-text-field
            v-model="closeForm.notes"
            label="Notas de cierre (opcional)"
            variant="solo-filled"
          />
        </v-card-text>

        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="closeDialog = false">Cancelar</v-btn>

          <v-btn
            color="error"
            :disabled="Number(closeForm.countedUsd) < 0 || Number(closeForm.countedVes) < 0"
            :loading="actionLoading"
            variant="flat"
            @click="handleCloseCash"
          >
            Confirmar Cierre
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- DIALOGO: MOVIMIENTO MANUAL -->
    <v-dialog v-model="movementDialog" max-width="500">
      <v-card class="pa-4" :title="movementForm.type === 'INGRESO' ? 'Registrar Ingreso Manual' : 'Registrar Retiro de Caja'">
        <v-card-text>
          <v-select
            v-model="movementForm.type"
            :items="['INGRESO', 'RETIRO']"
            label="Tipo de movimiento"
            variant="solo-filled"
          />

          <v-select
            v-model="movementForm.method"
            :items="PAYMENT_METHODS"
            label="Método"
            variant="solo-filled"
          />

          <v-row dense>
            <v-col cols="12" sm="6">
              <v-text-field
                v-model.number="movementForm.dolarValue"
                label="Monto (USD)"
                min="0"
                prefix="$"
                step="0.01"
                type="number"
                variant="solo-filled"
              />
            </v-col>

            <v-col cols="12" sm="6">
              <v-text-field
                v-model="movementForm.bsValue"
                label="Monto (Bs.)"
                min="0"
                prefix="Bs."
                step="0.01"
                type="number"
                variant="solo-filled"
                @blur="movementConv.formatBsOnBlur"
                @focus="movementConv.isUserTypingBs.value = true"
              />
            </v-col>
          </v-row>

          <v-text-field
            v-model="movementForm.motive"
            label="Motivo"
            placeholder="Ej. Reposición de sencillo o retiro del dueño"
            variant="solo-filled"
          />
        </v-card-text>

        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="movementDialog = false">Cancelar</v-btn>

          <v-btn
            color="primary"
            :disabled="!movementForm.motive.trim() || !(Number(movementForm.dolarValue) > 0)"
            :loading="actionLoading"
            variant="flat"
            @click="handleSaveMovement"
          >
            Guardar
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- DIALOGO: GASTO OPERATIVO -->
    <v-dialog v-model="expenseDialog" max-width="540">
      <v-card class="pa-4" :title="editingExpenseId ? 'Editar Gasto Operativo' : 'Registrar Gasto Operativo'">
        <v-card-text>
          <v-row dense>
            <v-col cols="12" sm="6">
              <v-select
                v-model="expenseForm.category"
                :items="OPERATING_EXPENSE_CATEGORIES"
                label="Categoría"
                variant="solo-filled"
              />
            </v-col>

            <v-col cols="12" sm="6">
              <v-text-field
                v-model="expenseForm.date"
                label="Fecha"
                type="date"
                variant="solo-filled"
              />
            </v-col>
          </v-row>

          <v-text-field
            v-model="expenseForm.description"
            label="Descripción"
            placeholder="Ej. Pago de electricidad local"
            variant="solo-filled"
          />

          <v-select
            v-model="expenseForm.method"
            :items="PAYMENT_METHODS"
            label="Método de pago"
            variant="solo-filled"
          />

          <v-row dense>
            <v-col cols="12" sm="6">
              <v-text-field
                v-model.number="expenseForm.dolarValue"
                label="Monto (USD)"
                min="0"
                prefix="$"
                step="0.01"
                type="number"
                variant="solo-filled"
              />
            </v-col>

            <v-col cols="12" sm="6">
              <v-text-field
                v-model="expenseForm.bsValue"
                label="Monto (Bs.)"
                min="0"
                prefix="Bs."
                step="0.01"
                type="number"
                variant="solo-filled"
                @blur="expenseConv.formatBsOnBlur"
                @focus="expenseConv.isUserTypingBs.value = true"
              />
            </v-col>
          </v-row>
        </v-card-text>

        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="expenseDialog = false">Cancelar</v-btn>

          <v-btn
            color="primary"
            :disabled="!expenseForm.description.trim() || !(Number(expenseForm.dolarValue) > 0)"
            :loading="actionLoading"
            variant="flat"
            @click="handleSaveExpense"
          >
            {{ editingExpenseId ? 'Guardar cambios' : 'Registrar gasto' }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- DIALOGO: ELIMINAR GASTO -->
    <v-dialog
      max-width="420"
      :model-value="!!deleteTarget"
      @update:model-value="val => { if (!val) deleteTarget = null }"
    >
      <v-card v-if="deleteTarget" class="pa-4" title="¿Eliminar gasto operativo?">
        <v-card-text>
          Se eliminará <strong>{{ deleteTarget.description }}</strong> ({{ formatMoney(deleteTarget.dolarValue) }}).
        </v-card-text>

        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="deleteTarget = null">Cancelar</v-btn>
          <v-btn color="error" :loading="actionLoading" variant="flat" @click="confirmDeleteExpense">Eliminar</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>
