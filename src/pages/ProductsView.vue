<script setup>
  import { computed, onMounted, ref } from 'vue'
  import TableBase from '@/components/TableBase.vue'
  import { useProductStore } from '@/stores/productStore'
  import { useProviderStore } from '@/stores/providerStore'
  import { formatMoney } from '@/utiliy/format'
  import { useAuthStore } from '../stores/authStore'
  import { useLotStore } from '../stores/lotStore'
  const providerStore = useProviderStore()
  const authStore = useAuthStore()
  const lotStore = useLotStore()
  const productStore = useProductStore()
  const providers = computed(() =>
    (providerStore.items || []).map(p => ({
      title: p.name || p.providerName, // Ajusta según la propiedad de tu modelo
      value: p.providerId || p.id,
    })),
  )

  const headers = ref([
    { title: 'ID', value: 'productId' },
    { title: 'Nombre', value: 'name' },
    { title: 'Altura', value: 'height' },
    { title: 'Ancho', value: 'width' },
    { title: 'Largo', value: 'length' },
    { title: 'Alícuota IVA', value: 'taxType' },
    { title: 'Costo real', value: 'cost' },
    { title: 'Margen', value: 'marginPercent' },
    { title: 'Precio recomendado', value: 'recommendedPrice' },
    { title: 'Precio de venta', value: 'price' },
    { title: 'Cantidad', value: 'quantity' },
    { title: 'Lote', value: 'lot' },
    authStore.hasRole('Administrador') ? { title: 'Acciones', value: 'actions' } : {},
  ])
  // Recalcula en vivo el precio recomendado con el margen escrito en el formulario
  // (misma fórmula que la API: costo base × (1 + margen), redondeado hacia arriba al céntimo)
  function recommendedHint (form) {
    const baseCost = form?.pricing?.baseCost
    if ([null, undefined].includes(baseCost)) return 'Déjalo vacío para usar el precio recomendado (se calcula cuando el producto tenga lotes)'
    const margin = [null, undefined, ''].includes(form.marginPercent) ? 30 : Number(form.marginPercent)
    const recommended = Math.ceil(Math.round(baseCost * (1 + margin / 100) * 10_000) / 100) / 100
    return `Recomendado: ${formatMoney(recommended)} (costo real base ${formatMoney(baseCost)} + ${margin}%). Déjalo vacío para usar el recomendado.`
  }
  const fields = ref([
    { title: 'Nombre', value: 'name', type: 'text' },
    { title: 'Altura', value: 'height', type: 'text' },
    { title: 'Ancho', value: 'width', type: 'text' },
    { title: 'Largo', value: 'length', type: 'text' },
    {
      title: 'Clasificación IVA',
      value: 'taxType',
      type: 'select',
      options: [
        { title: 'General (16%)', value: 'G' },
        { title: 'Reducida (8%)', value: 'R' },
        { title: 'Adicional (31%)', value: 'A' },
        { title: 'Exento / exonerado', value: 'E' },
      ],
    },
    { title: 'Margen sobre el costo (%)', value: 'marginPercent', type: 'number', hint: 'Se usa para calcular el precio recomendado (30% si se deja vacío)' },
    { title: 'Precio de venta ($)', value: 'salePrice', type: 'number', hint: recommendedHint },
    { title: 'Stock mínimo', value: 'minStock', type: 'number', hint: 'Por debajo de esta cantidad el producto se marca con stock bajo (10 si se deja vacío)' },
  ])
  const subTableHeaders = ref([
    { title: 'ID', value: 'lotId' },
    { title: 'Proveedor', value: 'provider.name' },
    { title: 'Cantidad inicial', value: 'initialQuantity' },
    { title: 'Cantidad actual', value: 'actualQuantity' },
    { title: 'Estado', value: 'status' },
    { title: 'Fecha de compra', value: 'date' },
    { title: 'Costo base', value: 'basePrice' },
    { title: 'Gasto/ud.', value: 'expensePerUnit' },
    { title: 'Costo real', value: 'price' },
    authStore.hasRole('Administrador') ? { title: 'Acciones', value: 'actions' } : {},
  ])
  const subFields = computed(() => [
    { title: 'Cantidad', value: 'quantity', type: 'number' },
    { title: 'Fecha de compra', value: 'date', type: 'date' },
    { title: 'Costo real ($)', value: 'price', type: 'number' },
    {
      title: 'Proveedor',
      value: 'providerId',
      type: 'select',
      options: providers.value,
    },
  ])
  onMounted(async () => {
    await providerStore.getItem(1, -1)
  })
</script>
<template>
  <TableBase
    :can-add="authStore.hasRole('Administrador')"
    :fields="fields"
    :headers="headers"
    :items="productStore.items"
    :name-space="'Productos'"
    :store="productStore"
    :sub-fields="subFields"
    :sub-name-space="'Lotes'"
    :sub-store="lotStore"
    :sub-table-headers="subTableHeaders"
  />

</template>
<style scoped>

</style>
