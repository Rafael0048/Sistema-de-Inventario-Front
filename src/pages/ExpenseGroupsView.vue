<script setup>
  import { onMounted, ref, watch } from 'vue'
  import ExpenseGroupDialog from '@/components/ExpenseGroupDialog.vue'
  import { useExpenseGroupStore } from '@/stores/expenseGroupStore'
  import { formatMoney } from '@/utiliy/format'

  const expenseGroupStore = useExpenseGroupStore()
  const loading = ref(false)
  const search = ref('')
  const dialogOpen = ref(false)
  const editingGroup = ref(null)
  const deleteTarget = ref(null)
  const deleting = ref(false)
  let searchTimer = null

  async function loadGroups () {
    loading.value = true
    try {
      await expenseGroupStore.getItem(1, -1, search.value.trim() || null)
    } catch {
      // El store ya mostró el motivo
    } finally {
      loading.value = false
    }
  }

  onMounted(loadGroups)

  watch(search, () => {
    clearTimeout(searchTimer)
    searchTimer = setTimeout(loadGroups, 300)
  })

  function openCreate () {
    editingGroup.value = null
    dialogOpen.value = true
  }

  function openEdit (group) {
    editingGroup.value = group
    dialogOpen.value = true
  }

  async function confirmDelete () {
    if (!deleteTarget.value) return
    deleting.value = true
    try {
      await expenseGroupStore.deleteItem(deleteTarget.value)
      deleteTarget.value = null
    } catch {
      // El store ya mostró el motivo
    } finally {
      deleting.value = false
    }
  }
</script>

<template>
  <v-container class="pa-6" fluid>
    <div class="d-flex justify-space-between align-center flex-wrap ga-3 mb-6">
      <div>
        <h1 class="text-h4 font-weight-bold">Grupos de Gastos Varios</h1>

        <p class="text-subtitle-2 text-medium-emphasis">
          Guarda gastos operativos (peajes, fletes, descarga) como grupos y aplícalos en tus compras para calcular el precio real por unidad.
        </p>
      </div>

      <v-btn
        color="primary"
        prepend-icon="mdi-plus"
        size="large"
        @click="openCreate"
      >
        Nuevo grupo de gastos
      </v-btn>
    </div>

    <v-card border class="pa-4 mb-6" elevation="0">
      <v-text-field
        v-model="search"
        autocomplete="off"
        clearable
        density="compact"
        hide-details
        label="Buscar grupo por nombre o descripción"
        prepend-inner-icon="mdi-magnify"
        variant="outlined"
      />
    </v-card>

    <v-progress-linear v-if="loading" class="mb-4" color="primary" indeterminate />

    <v-row v-if="expenseGroupStore.items.length > 0">
      <v-col
        v-for="group in expenseGroupStore.items"
        :key="group.expenseGroupId"
        cols="12"
        lg="4"
        md="6"
      >
        <v-card border class="h-100 d-flex flex-column" elevation="1" rounded="lg">
          <v-card-item>
            <template #prepend>
              <v-avatar color="primary" variant="tonal">
                <v-icon>mdi-truck-fast-outline</v-icon>
              </v-avatar>
            </template>

            <v-card-title class="font-weight-bold">
              {{ group.name }}
            </v-card-title>

            <v-card-subtitle v-if="group.description">
              {{ group.description }}
            </v-card-subtitle>

            <template #append>
              <v-chip color="primary" label variant="tonal">
                <span class="font-weight-bold">{{ formatMoney(group.totalAmount) }}</span>
              </v-chip>
            </template>
          </v-card-item>

          <v-divider />

          <v-card-text class="flex-grow-1 pa-3">
            <div class="text-caption text-medium-emphasis mb-2">
              Detalle de gastos ({{ group.items?.length || 0 }})
            </div>

            <v-list class="pa-0" density="compact">
              <v-list-item
                v-for="item in group.items"
                :key="item.expenseGroupItemId"
                class="px-2"
              >
                <v-list-item-title class="text-body-2">
                  {{ item.description }}
                </v-list-item-title>

                <template #append>
                  <span class="font-weight-medium text-body-2">
                    {{ formatMoney(item.amount) }}
                  </span>
                </template>
              </v-list-item>
            </v-list>
          </v-card-text>

          <v-divider />

          <v-card-actions class="px-4 py-2">
            <span class="text-caption text-medium-emphasis">
              Total: <strong>{{ formatMoney(group.totalAmount) }}</strong>
            </span>

            <v-spacer />

            <v-btn
              color="primary"
              icon="mdi-pencil"
              size="small"
              title="Editar grupo"
              variant="text"
              @click="openEdit(group)"
            />

            <v-btn
              color="error"
              icon="mdi-delete-outline"
              size="small"
              title="Eliminar grupo"
              variant="text"
              @click="deleteTarget = group"
            />
          </v-card-actions>
        </v-card>
      </v-col>
    </v-row>

    <v-card
      v-else-if="!loading"
      border
      class="pa-8 text-center"
      elevation="0"
      rounded="lg"
    >
      <v-icon class="mb-3" color="primary" size="48">mdi-receipt-text-plus-outline</v-icon>
      <div class="text-h6 font-weight-bold mb-1">Aún no hay grupos de gastos registrados</div>

      <p class="text-body-2 text-medium-emphasis mb-4">
        Por ejemplo: <strong>Grupo gastos Valencia</strong> con <em>Peaje San Antonio ($100)</em> y <em>Descarga del camión ($60)</em>.
      </p>

      <v-btn color="primary" prepend-icon="mdi-plus" @click="openCreate">
        Crear primer grupo
      </v-btn>
    </v-card>

    <ExpenseGroupDialog
      v-model="dialogOpen"
      :group="editingGroup"
    />

    <v-dialog
      max-width="440"
      :model-value="!!deleteTarget"
      @update:model-value="val => { if (!val) deleteTarget = null }"
    >
      <v-card v-if="deleteTarget" class="pa-4" title="¿Eliminar grupo de gastos?">
        <v-card-text>
          Se eliminará el grupo <strong>{{ deleteTarget.name }}</strong>. Las compras ya registradas conservarán su historial de gastos intacto.
        </v-card-text>

        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="deleteTarget = null">Cancelar</v-btn>
          <v-btn color="error" :loading="deleting" variant="flat" @click="confirmDelete">Eliminar</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>
