<script setup>
  import { computed, ref, watch } from 'vue'
  import { useExpenseGroupStore } from '@/stores/expenseGroupStore'
  import { formatMoney } from '@/utiliy/format'
  import { expensesTotal, roundMoney } from '@/utiliy/purchaseExpenses'

  const modelValue = defineModel({ type: Boolean, default: false })

  const props = defineProps({
    group: {
      type: Object,
      default: null,
    },
  })

  const emit = defineEmits(['saved'])

  const expenseGroupStore = useExpenseGroupStore()
  const loading = ref(false)
  const previewUnits = ref(100)

  const form = ref({
    name: '',
    description: '',
    items: [{ description: '', amount: '' }],
  })

  const isEditing = computed(() => !!props.group?.expenseGroupId)

  function resetForm () {
    form.value = props.group
      ? {
        name: props.group.name || '',
        description: props.group.description || '',
        items: (props.group.items || []).length > 0
          ? props.group.items.map(item => ({
            description: item.description,
            amount: Number(item.amount),
          }))
          : [{ description: '', amount: '' }],
      }
      : {
        name: '',
        description: '',
        items: [{ description: '', amount: '' }],
      }
    previewUnits.value = 100
  }

  watch(modelValue, open => {
    if (open) resetForm()
  }, { immediate: true })

  function addExpenseRow () {
    form.value.items.push({ description: '', amount: '' })
  }

  function removeExpenseRow (index) {
    if (form.value.items.length <= 1) return
    form.value.items.splice(index, 1)
  }

  const totalAmount = computed(() => expensesTotal(form.value.items))

  const previewPerUnit = computed(() => {
    const units = Number(previewUnits.value) || 0
    if (units <= 0 || totalAmount.value <= 0) return 0
    return roundMoney(totalAmount.value / units)
  })

  const canSave = computed(() => {
    if (!form.value.name.trim()) return false
    if (form.value.items.length === 0) return false
    return form.value.items.every(item =>
      String(item.description || '').trim() !== ''
      && item.amount !== ''
      && item.amount !== null
      && Number.isFinite(Number(item.amount))
      && Number(item.amount) >= 0,
    )
  })

  async function save () {
    if (!canSave.value) return
    loading.value = true
    try {
      const payload = {
        name: form.value.name.trim(),
        description: form.value.description.trim() || null,
        items: form.value.items.map(item => ({
          description: item.description.trim(),
          amount: Number(item.amount),
        })),
      }
      const saved = isEditing.value
        ? await expenseGroupStore.editItem({
          expenseGroupId: props.group.expenseGroupId,
          ...payload,
        })
        : await expenseGroupStore.addItem(payload)

      emit('saved', saved)
      modelValue.value = false
    } catch {
      // El store ya mostró el error
    } finally {
      loading.value = false
    }
  }
</script>

<template>
  <v-dialog v-model="modelValue" max-width="640" scrollable>
    <v-card class="pa-2" rounded="lg">
      <v-card-title class="d-flex align-center justify-space-between">
        <span>{{ isEditing ? 'Editar grupo de gastos' : 'Nuevo grupo de gastos varios' }}</span>
        <v-btn icon="mdi-close" variant="text" @click="modelValue = false" />
      </v-card-title>

      <v-divider />

      <v-card-text class="pa-4">
        <v-text-field
          v-model="form.name"
          autocomplete="off"
          label="Nombre del grupo"
          placeholder="Ej. Grupo gastos Valencia"
          variant="solo-filled"
        />

        <v-text-field
          v-model="form.description"
          autocomplete="off"
          label="Descripción (opcional)"
          placeholder="Ej. Peajes, flete y descarga de mercancía"
          variant="solo-filled"
        />

        <div class="d-flex align-center justify-space-between mt-2 mb-3">
          <span class="text-subtitle-2 font-weight-bold">Gastos incluidos</span>

          <v-btn
            color="primary"
            prepend-icon="mdi-plus"
            size="small"
            variant="tonal"
            @click="addExpenseRow"
          >
            Agregar gasto
          </v-btn>
        </div>

        <div
          v-for="(item, index) in form.items"
          :key="index"
          class="d-flex align-center ga-2 mb-2"
        >
          <v-text-field
            v-model="item.description"
            autocomplete="off"
            class="flex-grow-1"
            density="compact"
            hide-details
            label="Concepto"
            placeholder="Ej. Peaje San Antonio"
            variant="solo-filled"
          />

          <div style="width: 145px;">
            <v-text-field
              v-model.number="item.amount"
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
            :disabled="form.items.length <= 1"
            icon="mdi-delete-outline"
            size="small"
            variant="text"
            @click="removeExpenseRow(index)"
          />
        </div>

        <v-sheet border class="pa-3 mt-4 rounded-lg" color="surface-variant">
          <div class="d-flex align-center justify-space-between">
            <span class="text-subtitle-2 font-weight-medium">Total de gastos del grupo</span>
            <span class="text-h6 font-weight-bold text-primary">{{ formatMoney(totalAmount) }}</span>
          </div>

          <v-divider class="my-2" />

          <div class="d-flex align-center justify-space-between ga-3 flex-wrap">
            <div class="d-flex align-center ga-2">
              <span class="text-caption">Simular entre</span>

              <div style="width: 90px;">
                <v-text-field
                  v-model.number="previewUnits"
                  density="compact"
                  hide-details
                  min="1"
                  type="number"
                  variant="outlined"
                />
              </div>

              <span class="text-caption">unidades:</span>
            </div>

            <span class="text-body-2 font-weight-bold">
              +{{ formatMoney(previewPerUnit) }} / unidad
            </span>
          </div>
        </v-sheet>
      </v-card-text>

      <v-divider />

      <v-card-actions class="pa-4">
        <v-spacer />
        <v-btn variant="text" @click="modelValue = false">Cancelar</v-btn>

        <v-btn
          color="primary"
          :disabled="!canSave"
          :loading="loading"
          variant="flat"
          @click="save"
        >
          {{ isEditing ? 'Guardar cambios' : 'Guardar grupo' }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
