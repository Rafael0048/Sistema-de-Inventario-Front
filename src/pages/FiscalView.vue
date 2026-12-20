<script setup>
  import { computed, onMounted, ref } from 'vue'
  import { useAlertStore } from '../stores/alertStore'
  import apiCall from '../utiliy/ApiCall'
  import { localDate } from '../utiliy/dates'
  import { exportToExcel } from '../utiliy/exportExcel'
  import { escapeHtml, formatMoney } from '../utiliy/format'
  import { htmlTable, printHtml } from '../utiliy/printHtml'

  const alertStore = useAlertStore()
  const tab = ref('documents')
  const loading = ref(false)
  const saving = ref(false)
  const settings = ref({})
  const series = ref([])
  const documents = ref([])
  const guides = ref([])
  const contingencies = ref([])
  const rules = ref([])
  const withholdings = ref([])
  const salesBook = ref({ rows: [], totals: {} })
  const purchaseBook = ref({ rows: [], totals: {} })
  const startDate = ref('')
  const endDate = ref('')
  const filterChannel = ref('')
  const issueForm = ref({
    saleId: '',
    seriesId: null,
    channel: 'Digital',
    controlNumber: '',
    machineSerial: '',
    currency: 'USD',
    exchangeRate: '',
    currencyToUsdRate: '',
    exchangeRateSource: 'Tasa BCV ingresada por el administrador',
    receiverIdType: '',
    receiverId: '',
    receiverName: '',
    receiverAddress: '',
    receiverPhone: '',
    receiverEmail: '',
    providerAssignment: '',
  })
  const noteForm = ref({
    originalDocumentId: '',
    docType: 'NOTA_CREDITO',
    noteKind: 'DEVOLUCION',
    reason: '',
    seriesId: null,
    channel: 'Digital',
    controlNumber: '',
    machineSerial: '',
    lines: '[{"description":"","amount":0,"taxType":"G","taxRate":16,"quantity":1}]',
  })
  const guideForm = ref({
    seriesId: null,
    channel: 'MaquinaFiscal',
    controlNumber: '',
    machineSerial: '',
    receiverName: '',
    receiverIdType: 'RIF',
    receiverId: '',
    receiverAddress: '',
    reason: '',
    lines: '[{"description":"","quantity":1,"capacity":"","weight":"","volume":""}]',
  })
  const contingencyForm = ref({
    reason: 'FALLA_INTERNET',
    startedAt: '',
    issuedAt: '',
    paperDocumentNumber: '',
    controlNumber: '',
    document: '{}',
  })
  const ruleForm = ref({ taxType: 'IVA', concept: '', rate: null })
  const withholdingForm = ref({
    taxType: 'IVA',
    direction: 'EMITIDA',
    ruleId: null,
    period: localDate().slice(0, 7),
    number: '',
    agentName: '',
    agentRif: '',
    subjectName: '',
    subjectRif: '',
    invoiceNumber: '',
    invoiceControlNumber: '',
    invoiceDate: '',
    totalAmount: 0,
    taxableBase: 0,
    taxAmount: 0,
  })
  const fiscalSeries = computed(() => series.value.filter(item => item.active))
  const visibleRules = computed(() => rules.value.filter(rule =>
    rule.taxType === withholdingForm.value.taxType && rule.active && rule.rate !== null,
  ))

  const documentColumns = [
    { header: 'Fecha', key: 'issueDate' },
    { header: 'Tipo', key: 'docType' },
    { header: 'Número', key: 'documentNumber' },
    { header: 'Control', key: 'controlNumber' },
    { header: 'Canal', key: 'channel' },
    { header: 'Cliente', key: 'receiverName' },
    { header: 'Moneda', key: 'currency' },
    { header: 'Total', key: 'total', format: 'money' },
    { header: 'Total VES', key: 'totalVes', format: 'money' },
  ]
  const contingencyColumns = [
    { header: 'Identificador', key: 'internalId' },
    { header: 'Fecha', key: 'issuedAt' },
    { header: 'Folio papel', key: 'paperDocumentNumber' },
    { header: 'Control', key: 'controlNumber' },
    { header: 'Motivo', key: 'reason' },
    { header: 'Estado', key: 'status' },
  ]

  async function loadAll () {
    loading.value = true
    try {
      const responses = await Promise.all([
        apiCall('get', '/fiscal/config'),
        apiCall('get', '/fiscal/series'),
        apiCall('get', '/fiscal/documents', { startDate: startDate.value || undefined, endDate: endDate.value || undefined, channel: filterChannel.value || undefined }),
        apiCall('get', '/fiscal/delivery-guides'),
        apiCall('get', '/fiscal/contingencies'),
        apiCall('get', '/fiscal/withholding-rules'),
        apiCall('get', '/fiscal/withholdings'),
        apiCall('get', '/fiscal/books/sales', { startDate: startDate.value || undefined, endDate: endDate.value || undefined, channel: filterChannel.value || undefined }),
        apiCall('get', '/fiscal/books/purchases', { startDate: startDate.value || undefined, endDate: endDate.value || undefined }),
      ])
      settings.value = responses[0].data
      series.value = responses[1].data
      documents.value = responses[2].data
      guides.value = responses[3].data
      contingencies.value = responses[4].data
      rules.value = responses[5].data
      withholdings.value = responses[6].data
      salesBook.value = responses[7].data
      purchaseBook.value = responses[8].data
    } catch (error) {
      alertStore.showAlert('error', error.message, 'No se pudo cargar el módulo fiscal')
    } finally {
      loading.value = false
    }
  }

  function parseJson (value, label) {
    try {
      return JSON.parse(value)
    } catch {
      throw new Error(`${label} debe ser JSON válido`)
    }
  }

  async function saveSettings () {
    saving.value = true
    try {
      const response = await apiCall('put', '/fiscal/config', settings.value)
      settings.value = response.data
      alertStore.showAlert('success', 'Configuración guardada', 'Fiscal')
    } catch (error) {
      alertStore.showAlert('error', error.message, 'No se pudo guardar la configuración fiscal')
    } finally {
      saving.value = false
    }
  }

  const seriesForm = ref({ branchName: '', code: '', channel: 'Digital', controlPrefix: '00-' })
  async function addSeries () {
    try {
      await apiCall('post', '/fiscal/series', seriesForm.value)
      seriesForm.value = { branchName: '', code: '', channel: 'Digital', controlPrefix: '00-' }
      await loadAll()
    } catch (error) {
      alertStore.showAlert('error', error.message, 'No se pudo crear la serie')
    }
  }

  async function registerInvoice () {
    saving.value = true
    try {
      const payload = {
        ...issueForm.value,
        saleId: Number(issueForm.value.saleId),
        seriesId: Number(issueForm.value.seriesId),
        exchangeRate: Number(issueForm.value.exchangeRate),
        currencyToUsdRate: issueForm.value.currency === 'EUR' ? Number(issueForm.value.currencyToUsdRate) : undefined,
        providerAssignment: issueForm.value.providerAssignment ? parseJson(issueForm.value.providerAssignment, 'La asignación del proveedor') : undefined,
      }
      await apiCall('post', `/fiscal/sales/${payload.saleId}/invoice`, payload)
      alertStore.showAlert('success', 'Documento fiscal registrado. Confirme que fue emitido por el proveedor o dispositivo autorizado.', 'Registro completado')
      await loadAll()
    } catch (error) {
      alertStore.showAlert('error', error.message, 'No se pudo registrar la factura')
    } finally {
      saving.value = false
    }
  }

  async function createNote () {
    saving.value = true
    try {
      const originalDocumentId = Number(noteForm.value.originalDocumentId)
      const payload = {
        ...noteForm.value,
        seriesId: Number(noteForm.value.seriesId),
        lines: parseJson(noteForm.value.lines, 'Las líneas de la nota'),
      }
      await apiCall('post', `/fiscal/documents/${originalDocumentId}/notes`, payload)
      await loadAll()
      alertStore.showAlert('success', 'Nota registrada y vinculada a la factura original', 'Fiscal')
    } catch (error) {
      alertStore.showAlert('error', error.message, 'No se pudo registrar la nota')
    } finally {
      saving.value = false
    }
  }

  async function createGuide () {
    saving.value = true
    try {
      await apiCall('post', '/fiscal/delivery-guides', {
        ...guideForm.value,
        seriesId: Number(guideForm.value.seriesId),
        lines: parseJson(guideForm.value.lines, 'Las líneas de la guía'),
      })
      await loadAll()
      alertStore.showAlert('success', 'Guía de despacho registrada', 'Fiscal')
    } catch (error) {
      alertStore.showAlert('error', error.message, 'No se pudo registrar la guía')
    } finally {
      saving.value = false
    }
  }

  function printDocument (documentRecord) {
    const lines = htmlTable([
      { header: 'Código', key: 'code' },
      { header: 'Descripción', key: 'description' },
      { header: 'Cantidad', key: 'quantity', format: 'number' },
      { header: `Precio (${documentRecord.currency})`, key: 'unitPrice', format: 'money' },
      { header: 'Monto', key: 'amount', format: 'money' },
      { header: 'IVA %', key: 'taxRate', format: 'number' },
    ], documentRecord.lines || [])
    const printerInfo = documentRecord.printerInfo ? parseJson(documentRecord.printerInfo, 'Los metadatos del proveedor') : {}
    const legend = documentRecord.issuerTaxpayerType === 'Formal' ? '<p><strong>Contribuyentes Formales del IVA</strong></p>' : ''
    const notice = settings.value.legalNotice ? `<p>${escapeHtml(settings.value.legalNotice)}</p>` : ''
    printHtml(`${documentRecord.docType} ${documentRecord.documentNumber}`, `
      <div class="header">
        <div><h1>${escapeHtml(documentRecord.issuerName)}</h1><div>RIF: ${escapeHtml(documentRecord.issuerRif)}</div><div>${escapeHtml(documentRecord.issuerAddress)}</div></div>
        <div style="text-align:right"><h1>${escapeHtml(documentRecord.docType === 'FACTURA' ? 'Factura' : documentRecord.docType.replaceAll('_', ' '))}</h1>
          <div>${escapeHtml(documentRecord.documentNumber)}</div><div>N° de Control: ${escapeHtml(documentRecord.controlNumber)}</div>
          <div>Fecha: ${escapeHtml(documentRecord.issueDate)} · ${escapeHtml(documentRecord.issueTime)}</div>
        </div>
      </div>
      ${legend}
      <p><strong>Receptor:</strong> ${escapeHtml(documentRecord.receiverName)} · ${escapeHtml(documentRecord.receiverIdType)} ${escapeHtml(documentRecord.receiverId)}</p>
      <p><strong>Domicilio:</strong> ${escapeHtml(documentRecord.receiverAddress || '')}</p>
      ${lines}
      <div class="totals">
        <div><span>Exento (${escapeHtml(documentRecord.currency)})</span><strong>${formatMoney(documentRecord.exempt)}</strong></div>
        <div><span>Base general / IVA</span><strong>${formatMoney(documentRecord.baseGeneral)} / ${formatMoney(documentRecord.taxGeneral)}</strong></div>
        <div><span>Base reducida / IVA</span><strong>${formatMoney(documentRecord.baseReduced)} / ${formatMoney(documentRecord.taxReduced)}</strong></div>
        <div><span>Base adicional / IVA</span><strong>${formatMoney(documentRecord.baseLuxury)} / ${formatMoney(documentRecord.taxLuxury)}</strong></div>
        <div><span>Subtotal + IVA</span><strong>${formatMoney(documentRecord.total)} ${escapeHtml(documentRecord.currency)}</strong></div>
        <div><span>Subtotal + IVA en VES</span><strong>${formatMoney(documentRecord.totalVes)} VES</strong></div>
        <div><span>Tipo de cambio (${escapeHtml(documentRecord.exchangeRateSource)})</span><strong>${escapeHtml(documentRecord.exchangeRate)}</strong></div>
        <div><span>Base IGTF percibida</span><strong>${formatMoney(documentRecord.igtfBase)} ${escapeHtml(documentRecord.currency)}</strong></div>
        <div><span>IGTF ${escapeHtml(documentRecord.igtfRate)}%</span><strong>${formatMoney(documentRecord.igtfAmount)} ${escapeHtml(documentRecord.currency)} / ${formatMoney(documentRecord.igtfAmountVes)} VES</strong></div>
        <div class="grand"><span>Total a pagar</span><strong>${formatMoney(documentRecord.grandTotal)} ${escapeHtml(documentRecord.currency)} / ${formatMoney(documentRecord.grandTotalVes)} VES</strong></div>
      </div>
      <p>Asignado por: ${escapeHtml(printerInfo.providerName || printerInfo.machineSerial || 'Dispositivo fiscal')}</p>
      ${notice}
    `)
  }

  function printGuide (guide) {
    const legend = guide.issuerTaxpayerType === 'Ordinario' ? '' : '<p><strong>Contribuyente Formal</strong></p>'
    printHtml(`Guía ${guide.documentNumber}`, `
      <h1>${escapeHtml(guide.issuerName)} · Guía de Despacho</h1>
      <p>RIF: ${escapeHtml(guide.issuerRif)} · ${escapeHtml(guide.issuerAddress)}</p>
      ${legend}
      <p><strong>Número:</strong> ${escapeHtml(guide.documentNumber)} · <strong>Control:</strong> ${escapeHtml(guide.controlNumber)}</p>
      <p><strong>Receptor:</strong> ${escapeHtml(guide.receiverName)} · ${escapeHtml(guide.receiverIdType)} ${escapeHtml(guide.receiverId)}</p>
      <p><strong>Domicilio:</strong> ${escapeHtml(guide.receiverAddress)}</p>
      <p><strong>Motivo:</strong> ${escapeHtml(guide.reason)}</p>
      ${htmlTable([
        { header: 'Descripción', key: 'description' },
        { header: 'Cantidad', key: 'quantity', format: 'number' },
        { header: 'Capacidad', key: 'capacity' },
        { header: 'Peso', key: 'weight' },
        { header: 'Volumen', key: 'volume' },
    ], guide.lines || [])}
    `)
  }

  async function registerContingency () {
    saving.value = true
    try {
      await apiCall('post', '/fiscal/contingencies', {
        ...contingencyForm.value,
        document: parseJson(contingencyForm.value.document, 'El documento físico'),
      })
      contingencyForm.value.paperDocumentNumber = ''
      contingencyForm.value.controlNumber = ''
      await loadAll()
      alertStore.showAlert('success', 'Documento físico registrado para transcripción', 'Contingencia')
    } catch (error) {
      alertStore.showAlert('error', error.message, 'No se pudo registrar la contingencia')
    } finally {
      saving.value = false
    }
  }

  async function recoverContingency () {
    try {
      const response = await apiCall('post', '/fiscal/contingencies/recover', {})
      const result = response.data
      await loadAll()
      if (result?.status === 'ESPERANDO_DIA_SIGUIENTE') {
        alertStore.showAlert('info', 'La recuperación quedó registrada; el lote será preparable a partir del día siguiente.', 'Contingencia')
      } else {
        printHtml('Lote de contingencia', `
          <h1>Lote de contingencia #${result.batchId}</h1>
          <p>Estado: pendiente de transmisión al proveedor fiscal.</p>
          ${htmlTable(contingencyColumns, result.documents || [])}
        `)
      }
    } catch (error) {
      alertStore.showAlert('error', error.message, 'No se pudo preparar el lote')
    }
  }

  async function createRule () {
    try {
      await apiCall('post', '/fiscal/withholding-rules', {
        ...ruleForm.value,
        rate: ruleForm.value.rate === '' ? null : Number(ruleForm.value.rate),
      })
      ruleForm.value = { taxType: 'IVA', concept: '', rate: null }
      await loadAll()
    } catch (error) {
      alertStore.showAlert('error', error.message, 'No se pudo guardar la regla')
    }
  }

  async function createWithholding () {
    try {
      await apiCall('post', '/fiscal/withholdings', {
        ...withholdingForm.value,
        ruleId: Number(withholdingForm.value.ruleId),
        totalAmount: Number(withholdingForm.value.totalAmount),
        taxableBase: Number(withholdingForm.value.taxableBase),
        taxAmount: Number(withholdingForm.value.taxAmount),
      })
      await loadAll()
      alertStore.showAlert('success', 'Comprobante numerado y registrado', 'Retenciones')
    } catch (error) {
      alertStore.showAlert('error', error.message, 'No se pudo generar el comprobante')
    }
  }

  async function exportWithholdings (taxType) {
    try {
      const response = await apiCall('get', '/fiscal/withholdings/export', { taxType })
      const blob = new Blob([response.data], { type: taxType === 'ISLR' ? 'application/xml' : 'text/plain' })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = taxType === 'ISLR' ? 'retenciones-islr.xml' : 'retenciones-iva.txt'
      link.click()
      URL.revokeObjectURL(link.href)
    } catch (error) {
      alertStore.showAlert('error', error.message, 'No se pudo exportar el lote')
    }
  }

  async function exportBook (kind) {
    const book = kind === 'sales' ? salesBook.value : purchaseBook.value
    const columns = kind === 'sales'
      ? [
        { header: 'Fecha', key: 'date' }, { header: 'RIF', key: 'rif' }, { header: 'Razón social', key: 'customer' },
        { header: 'Documento', key: 'documentNumber' }, { header: 'Control', key: 'controlNumber' },
        { header: 'Nota de crédito/débito', key: 'noteNumber' }, { header: 'Factura afectada', key: 'affectedInvoice' },
        { header: 'Tipo', key: 'documentType' }, { header: 'Canal', key: 'channel' }, { header: 'Exento', key: 'exempt', format: 'money' },
        { header: 'Base 16%', key: 'baseGeneral', format: 'money' }, { header: 'IVA 16%', key: 'taxGeneral', format: 'money' },
        { header: 'Base 8%', key: 'baseReduced', format: 'money' }, { header: 'IVA 8%', key: 'taxReduced', format: 'money' },
        { header: 'Base 31%', key: 'baseLuxury', format: 'money' }, { header: 'IVA 31%', key: 'taxLuxury', format: 'money' },
        { header: 'Retención IVA', key: 'retainedVat', format: 'money' }, { header: 'IGTF', key: 'igtf', format: 'money' },
        { header: 'Total', key: 'total', format: 'money' }, { header: 'Moneda', key: 'currency' }, { header: 'Total VES', key: 'totalVes', format: 'money' },
      ]
      : [
        { header: 'Fecha', key: 'date' }, { header: 'Proveedor', key: 'provider' }, { header: 'RIF', key: 'rif' },
        { header: 'Compra', key: 'purchaseNumber' }, { header: 'Control', key: 'controlNumber' }, { header: 'Fecha factura', key: 'invoiceDate' },
        { header: 'Total', key: 'total', format: 'money' },
        { header: 'Base', key: 'base', format: 'money' }, { header: 'IVA', key: 'tax', format: 'money' },
        { header: 'Comprobante retención', key: 'withholdingNumber' }, { header: 'Entrega retención', key: 'withholdingDate' },
        { header: 'Crédito deducible', key: 'deductibleCredit', format: 'money' },
        { header: 'Crédito no deducible', key: 'nonDeductibleCredit', format: 'money' },
      ]
    await exportToExcel({
      filename: `libro-${kind}-${localDate()}`,
      sheetName: kind === 'sales' ? 'Libro de Ventas' : 'Libro de Compras',
      title: kind === 'sales' ? 'Libro de Ventas' : 'Libro de Compras',
      columns,
      rows: book.rows,
      totals: null,
    })
  }

  function printBook (kind) {
    const book = kind === 'sales' ? salesBook.value : purchaseBook.value
    const columns = kind === 'sales'
      ? [
        { header: 'Fecha', key: 'date' }, { header: 'RIF', key: 'rif' }, { header: 'Receptor', key: 'customer' },
        { header: 'Documento', key: 'documentNumber' }, { header: 'Control', key: 'controlNumber' },
        { header: 'Nota crédito/débito', key: 'noteNumber' }, { header: 'Factura afectada', key: 'affectedInvoice' },
        { header: 'Canal', key: 'channel' }, { header: 'Base general', key: 'baseGeneral', format: 'money' },
        { header: 'IVA general', key: 'taxGeneral', format: 'money' }, { header: 'Exento', key: 'exempt', format: 'money' },
        { header: 'IGTF', key: 'igtf', format: 'money' }, { header: 'Total', key: 'total', format: 'money' },
      ]
      : [
        { header: 'Fecha', key: 'date' }, { header: 'Proveedor', key: 'provider' }, { header: 'RIF', key: 'rif' },
        { header: 'Compra', key: 'purchaseNumber' }, { header: 'Control', key: 'controlNumber' },
        { header: 'Comprobante retención', key: 'withholdingNumber' }, { header: 'Entrega retención', key: 'withholdingDate' },
        { header: 'Base', key: 'base', format: 'money' },
        { header: 'IVA', key: 'tax', format: 'money' }, { header: 'Total', key: 'total', format: 'money' },
      ]
    printHtml(kind === 'sales' ? 'Libro de Ventas' : 'Libro de Compras', htmlTable(columns, book.rows))
  }

  onMounted(loadAll)
</script>

<template>
  <v-container class="pa-6" fluid>
    <div class="d-flex justify-space-between align-center mb-4">
      <div>
        <h1 class="text-h4 font-weight-bold">Módulo fiscal</h1>
        <p class="text-body-2 text-medium-emphasis">Los registros de emisión deben corresponder a documentos ya emitidos por un proveedor o equipo autorizado.</p>
      </div>

      <v-btn :loading="loading" prepend-icon="mdi-refresh" variant="tonal" @click="loadAll">Actualizar</v-btn>
    </div>

    <v-alert class="mb-4" type="warning" variant="tonal">
      La API del proveedor digital y el driver fiscal no están conectados. Los controles se registran después de una emisión externa confirmada. La transmisión automática de contingencias también queda pendiente de esa integración.
    </v-alert>

    <v-tabs v-model="tab" class="mb-4" color="primary" show-arrows>
      <v-tab value="documents">Documentos</v-tab>
      <v-tab value="contingency">Contingencia</v-tab>
      <v-tab value="withholding">Retenciones</v-tab>
      <v-tab value="books">Libros fiscales</v-tab>
      <v-tab value="settings">Configuración</v-tab>
    </v-tabs>

    <v-window v-model="tab">
      <v-window-item value="documents">
        <v-card class="pa-4 mb-4" title="Registrar factura ya emitida">
          <v-card-text>
            <v-row>
              <v-col cols="12" md="3"><v-text-field v-model="issueForm.saleId" label="ID de venta" type="number" variant="solo-filled" /></v-col>

              <v-col cols="12" md="3"><v-select
                v-model="issueForm.seriesId"
                item-title="branchName"
                item-value="seriesId"
                :items="fiscalSeries"
                label="Serie"
                variant="solo-filled"
              /></v-col>

              <v-col cols="12" md="3"><v-select v-model="issueForm.channel" :items="['Digital', 'MaquinaFiscal']" label="Canal" variant="solo-filled" /></v-col>
              <v-col cols="12" md="3"><v-text-field v-model="issueForm.controlNumber" label="Número de control asignado" variant="solo-filled" /></v-col>
              <v-col v-if="issueForm.channel === 'MaquinaFiscal'" cols="12" md="4"><v-text-field v-model="issueForm.machineSerial" label="Serial de máquina fiscal" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-select v-model="issueForm.currency" :items="['VES', 'USD', 'EUR']" label="Moneda" variant="solo-filled" /></v-col>
              <v-col cols="12" md="3"><v-text-field v-model="issueForm.exchangeRate" label="Tasa VES por moneda" type="number" variant="solo-filled" /></v-col>
              <v-col v-if="issueForm.currency === 'EUR'" cols="12" md="3"><v-text-field v-model="issueForm.currencyToUsdRate" label="USD equivalentes por EUR" type="number" variant="solo-filled" /></v-col>
              <v-col cols="12" md="4"><v-text-field v-model="issueForm.exchangeRateSource" label="Fuente de tasa (BCV)" variant="solo-filled" /></v-col>
              <v-col cols="12" md="4"><v-select v-model="issueForm.receiverIdType" :items="['RIF', 'CI', 'PASAPORTE']" label="Tipo de identificación del receptor" variant="solo-filled" /></v-col>
              <v-col cols="12" md="4"><v-text-field v-model="issueForm.receiverId" label="RIF / CI / Pasaporte" variant="solo-filled" /></v-col>
              <v-col cols="12" md="4"><v-text-field v-model="issueForm.receiverName" label="Nombre / razón social" variant="solo-filled" /></v-col>
              <v-col cols="12" md="6"><v-text-field v-model="issueForm.receiverAddress" label="Domicilio fiscal del receptor" variant="solo-filled" /></v-col>
              <v-col cols="12" md="3"><v-text-field v-model="issueForm.receiverPhone" label="Teléfono" variant="solo-filled" /></v-col>
              <v-col cols="12" md="3"><v-text-field v-model="issueForm.receiverEmail" label="Correo" variant="solo-filled" /></v-col>
              <v-col v-if="issueForm.channel === 'Digital'" cols="12"><v-textarea v-model="issueForm.providerAssignment" label="Respuesta de asignación del proveedor (JSON opcional)" rows="2" variant="solo-filled" /></v-col>
            </v-row>

            <v-btn color="primary" :disabled="!settings.enabled" :loading="saving" @click="registerInvoice">Registrar factura</v-btn>
          </v-card-text>
        </v-card>

        <v-card class="pa-4 mb-4" title="Notas de crédito y débito">
          <v-card-text>
            <v-row>
              <v-col cols="12" md="2"><v-text-field v-model="noteForm.originalDocumentId" label="ID factura original" type="number" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-select v-model="noteForm.docType" :items="['NOTA_CREDITO', 'NOTA_DEBITO']" label="Tipo" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-select v-model="noteForm.noteKind" :items="noteForm.docType === 'NOTA_CREDITO' ? ['DEVOLUCION', 'DESCUENTO', 'ANULACION'] : ['RECARGO']" label="Motivo" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-select v-model="noteForm.channel" :items="['Digital', 'MaquinaFiscal']" label="Canal" variant="solo-filled" /></v-col>

              <v-col cols="12" md="2"><v-select
                v-model="noteForm.seriesId"
                item-title="branchName"
                item-value="seriesId"
                :items="fiscalSeries"
                label="Serie"
                variant="solo-filled"
              /></v-col>

              <v-col cols="12" md="2"><v-text-field v-model="noteForm.controlNumber" label="Control asignado" variant="solo-filled" /></v-col>
              <v-col v-if="noteForm.channel === 'MaquinaFiscal'" cols="12" md="3"><v-text-field v-model="noteForm.machineSerial" label="Serial de máquina" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-text-field v-model="noteForm.reason" label="Descripción del motivo" variant="solo-filled" /></v-col>
              <v-col cols="12"><v-textarea v-model="noteForm.lines" label="Líneas JSON (amount es la base imponible)" rows="3" variant="solo-filled" /></v-col>
            </v-row>

            <v-btn color="primary" :loading="saving" @click="createNote">Registrar nota</v-btn>
          </v-card-text>
        </v-card>

        <v-card class="pa-4 mb-4" title="Guía de despacho">
          <v-card-text>
            <v-row>
              <v-col cols="12" md="3"><v-select
                v-model="guideForm.seriesId"
                item-title="branchName"
                item-value="seriesId"
                :items="fiscalSeries"
                label="Serie"
                variant="solo-filled"
              /></v-col>

              <v-col cols="12" md="3"><v-select v-model="guideForm.channel" :items="['Digital', 'MaquinaFiscal']" label="Canal" variant="solo-filled" /></v-col>
              <v-col cols="12" md="3"><v-text-field v-model="guideForm.controlNumber" label="Número de control" variant="solo-filled" /></v-col>
              <v-col v-if="guideForm.channel === 'MaquinaFiscal'" cols="12" md="3"><v-text-field v-model="guideForm.machineSerial" label="Serial de máquina" variant="solo-filled" /></v-col>
              <v-col cols="12" md="3"><v-text-field v-model="guideForm.reason" label="Motivo del traslado" variant="solo-filled" /></v-col>
              <v-col cols="12" md="4"><v-text-field v-model="guideForm.receiverName" label="Receptor" variant="solo-filled" /></v-col>
              <v-col cols="12" md="4"><v-text-field v-model="guideForm.receiverId" label="RIF / identificación" variant="solo-filled" /></v-col>
              <v-col cols="12" md="4"><v-text-field v-model="guideForm.receiverAddress" label="Domicilio del receptor" variant="solo-filled" /></v-col>
              <v-col cols="12"><v-textarea v-model="guideForm.lines" label="Bienes JSON (cada línea requiere capacity, weight o volume)" rows="3" variant="solo-filled" /></v-col>
            </v-row>

            <v-btn color="primary" :loading="saving" @click="createGuide">Registrar guía</v-btn>

            <v-data-table
              class="custom-table mt-4"
              density="comfortable"
              :headers="[{ title: 'Número', key: 'documentNumber' }, { title: 'Fecha', key: 'issueDate' }, { title: 'Receptor', key: 'receiverName' }, { title: 'Motivo', key: 'reason' }, { title: 'Estado', key: 'status' }, { title: 'PDF', key: 'actions' }]"
              hover
              :items="guides"
              items-per-page-text="Filas por página"
              no-data-text="Sin registros"
            >
              <template #item.actions="{ item }"><v-btn icon="mdi-printer" size="small" variant="text" @click="printGuide(item)" /></template>
            </v-data-table>
          </v-card-text>
        </v-card>

        <v-card class="pa-4 mb-4" title="Documentos registrados">
          <v-card-text>
            <v-row align="center" class="mb-4" dense>
              <v-col cols="12" md="3"><v-text-field
                v-model="startDate"
                density="compact"
                hide-details
                label="Desde"
                type="date"
                variant="solo-filled"
              /></v-col>

              <v-col cols="12" md="3"><v-text-field
                v-model="endDate"
                density="compact"
                hide-details
                label="Hasta"
                type="date"
                variant="solo-filled"
              /></v-col>

              <v-col cols="12" md="3"><v-select
                v-model="filterChannel"
                clearable
                density="compact"
                hide-details
                :items="['Digital', 'MaquinaFiscal']"
                label="Canal"
                variant="solo-filled"
              /></v-col>

              <v-col cols="12" md="3"><v-btn color="primary" :loading="loading" prepend-icon="mdi-filter" @click="loadAll">Filtrar</v-btn></v-col>
            </v-row>

            <v-data-table
              class="custom-table"
              density="comfortable"
              :headers="[...documentColumns.map(column => ({ title: column.header, key: column.key })), { title: 'PDF', key: 'actions' }]"
              hover
              :items="documents"
              items-per-page-text="Filas por página"
              no-data-text="Sin registros"
            >
              <template #item.actions="{ item }"><v-btn icon="mdi-printer" size="small" variant="text" @click="printDocument(item)" /></template>
            </v-data-table>
          </v-card-text>
        </v-card>
      </v-window-item>

      <v-window-item value="contingency">
        <v-card class="pa-4 mb-4" title="Transcribir documento preimpreso">
          <v-card-text>
            <v-row>
              <v-col cols="12" md="3"><v-select v-model="contingencyForm.reason" :items="[{ title: 'Corte eléctrico', value: 'FALLA_ELECTRICA' }, { title: 'Caída de internet', value: 'FALLA_INTERNET' }, { title: 'Proveedor inoperante', value: 'PROVEEDOR_INOPERANTE' }, { title: 'Otro', value: 'OTRO' }]" label="Motivo" variant="solo-filled" /></v-col>
              <v-col cols="12" md="3"><v-text-field v-model="contingencyForm.startedAt" label="Inicio de contingencia" type="datetime-local" variant="solo-filled" /></v-col>
              <v-col cols="12" md="3"><v-text-field v-model="contingencyForm.issuedAt" label="Emisión en papel" type="datetime-local" variant="solo-filled" /></v-col>
              <v-col cols="12" md="3"><v-text-field v-model="contingencyForm.paperDocumentNumber" label="Número preimpreso" variant="solo-filled" /></v-col>
              <v-col cols="12" md="4"><v-text-field v-model="contingencyForm.controlNumber" label="Número de control preimpreso" variant="solo-filled" /></v-col>
              <v-col cols="12"><v-textarea v-model="contingencyForm.document" label="Transcripción JSON del documento" rows="4" variant="solo-filled" /></v-col>
            </v-row>

            <v-btn color="primary" :loading="saving" @click="registerContingency">Guardar transcripción</v-btn>
            <v-btn class="ml-2" color="secondary" @click="recoverContingency">Registrar recuperación / preparar lote vencido</v-btn>
          </v-card-text>
        </v-card>

        <v-card class="pa-4 mb-4" title="Registro de contingencias">
          <v-data-table
            class="custom-table"
            density="comfortable"
            :headers="contingencyColumns.map(column => ({ title: column.header, key: column.key }))"
            hover
            :items="contingencies"
            items-per-page-text="Filas por página"
            no-data-text="Sin registros"
          />
        </v-card>
      </v-window-item>

      <v-window-item value="withholding">
        <v-card class="pa-4 mb-4" title="Reglas configurables de retención">
          <v-card-text>
            <v-alert class="mb-3" type="warning" variant="tonal">Los porcentajes ISLR no están precargados. Cargue únicamente reglas verificadas para el contribuyente y el decreto aplicable. La retención IVA admite 75% o 100%.</v-alert>

            <v-row>
              <v-col cols="12" md="3"><v-select v-model="ruleForm.taxType" :items="['IVA', 'ISLR']" label="Impuesto" variant="solo-filled" /></v-col>
              <v-col cols="12" md="5"><v-text-field v-model="ruleForm.concept" label="Concepto / fundamento" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-text-field v-model="ruleForm.rate" label="Porcentaje" type="number" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-btn color="primary" @click="createRule">Agregar regla</v-btn></v-col>
            </v-row>

            <v-data-table
              class="custom-table"
              density="comfortable"
              :headers="[{ title: 'Impuesto', key: 'taxType' }, { title: 'Concepto', key: 'concept' }, { title: 'Tasa %', key: 'rate' }, { title: 'Activa', key: 'active' }]"
              hover
              :items="rules"
              items-per-page-text="Filas por página"
              no-data-text="Sin registros"
            />
          </v-card-text>
        </v-card>

        <v-card class="pa-4 mb-4" title="Emitir comprobante de retención">
          <v-card-text>
            <v-row>
              <v-col cols="12" md="2"><v-select v-model="withholdingForm.direction" :items="[{ title: 'Emitida por mi empresa', value: 'EMITIDA' }, { title: 'Recibida de un tercero', value: 'RECIBIDA' }]" label="Dirección" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-select v-model="withholdingForm.taxType" :items="['IVA', 'ISLR']" label="Impuesto" variant="solo-filled" /></v-col>

              <v-col cols="12" md="3"><v-select
                v-model="withholdingForm.ruleId"
                item-title="concept"
                item-value="ruleId"
                :items="visibleRules"
                label="Regla configurada"
                variant="solo-filled"
              /></v-col>

              <v-col cols="12" md="2"><v-text-field v-model="withholdingForm.period" label="Período AAAA-MM" variant="solo-filled" /></v-col>
              <v-col v-if="withholdingForm.direction === 'RECIBIDA'" cols="12" md="3"><v-text-field v-model="withholdingForm.number" label="Número de comprobante recibido (14 dígitos)" variant="solo-filled" /></v-col>
              <v-col v-if="withholdingForm.direction === 'RECIBIDA'" cols="12" md="3"><v-text-field v-model="withholdingForm.agentName" label="Agente de retención" variant="solo-filled" /></v-col>
              <v-col v-if="withholdingForm.direction === 'RECIBIDA'" cols="12" md="2"><v-text-field v-model="withholdingForm.agentRif" label="RIF del agente" variant="solo-filled" /></v-col>
              <v-col cols="12" md="3"><v-text-field v-model="withholdingForm.subjectName" label="Sujeto retenido" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-text-field v-model="withholdingForm.subjectRif" label="RIF del sujeto" variant="solo-filled" /></v-col>
              <v-col cols="12" md="3"><v-text-field v-model="withholdingForm.invoiceNumber" label="Número de factura" variant="solo-filled" /></v-col>
              <v-col cols="12" md="3"><v-text-field v-model="withholdingForm.invoiceControlNumber" label="Control de factura" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-text-field v-model="withholdingForm.invoiceDate" label="Fecha DDMMAAAA" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-text-field v-model="withholdingForm.totalAmount" label="Total facturado" type="number" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-text-field v-model="withholdingForm.taxableBase" label="Base imponible" type="number" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-text-field v-model="withholdingForm.taxAmount" label="Impuesto causado" type="number" variant="solo-filled" /></v-col>
            </v-row>

            <v-btn color="primary" :disabled="!withholdingForm.ruleId" @click="createWithholding">Crear comprobante</v-btn>
          </v-card-text>
        </v-card>

        <v-card class="pa-4 mb-4" title="Comprobantes registrados">
          <v-card-actions>
            <v-btn @click="exportWithholdings('IVA')">Exportar lote IVA TXT</v-btn>
            <v-btn @click="exportWithholdings('ISLR')">Exportar lote ISLR XML</v-btn>
          </v-card-actions>

          <v-data-table
            class="custom-table"
            density="comfortable"
            :headers="[{ title: 'Número', key: 'number' }, { title: 'Período', key: 'period' }, { title: 'Dirección', key: 'direction' }, { title: 'Impuesto', key: 'taxType' }, { title: 'Factura', key: 'invoiceNumber' }, { title: 'Base', key: 'taxableBase' }, { title: 'Tasa', key: 'rate' }, { title: 'Retenido', key: 'withheldAmount' }]"
            hover
            :items="withholdings"
            items-per-page-text="Filas por página"
            no-data-text="Sin registros"
          />
        </v-card>
      </v-window-item>

      <v-window-item value="books">
        <v-card border class="pa-4 mb-4" elevation="0">
          <v-row align="center" dense>
            <v-col cols="12" md="3"><v-text-field
              v-model="startDate"
              density="compact"
              hide-details
              label="Desde"
              type="date"
              variant="solo-filled"
            /></v-col>

            <v-col cols="12" md="3"><v-text-field
              v-model="endDate"
              density="compact"
              hide-details
              label="Hasta"
              type="date"
              variant="solo-filled"
            /></v-col>

            <v-col cols="12" md="3"><v-select
              v-model="filterChannel"
              clearable
              density="compact"
              hide-details
              :items="['Digital', 'MaquinaFiscal']"
              label="Canal de venta"
              variant="solo-filled"
            /></v-col>

            <v-col cols="12" md="3"><v-btn color="primary" :loading="loading" prepend-icon="mdi-filter" @click="loadAll">Filtrar período</v-btn></v-col>
          </v-row>
        </v-card>

        <v-card class="pa-4 mb-4" title="Libro de Ventas">
          <v-card-actions>
            <v-btn @click="exportBook('sales')">Excel</v-btn>
            <v-btn @click="printBook('sales')">PDF / imprimir</v-btn>
          </v-card-actions>

          <v-data-table
            class="custom-table"
            density="comfortable"
            :headers="[{ title: 'Fecha', key: 'date' }, { title: 'RIF', key: 'rif' }, { title: 'Receptor', key: 'customer' }, { title: 'Documento', key: 'documentNumber' }, { title: 'Control', key: 'controlNumber' }, { title: 'Nota', key: 'noteNumber' }, { title: 'Factura afectada', key: 'affectedInvoice' }, { title: 'Tipo', key: 'documentType' }, { title: 'Canal', key: 'channel' }, { title: 'IVA retenido', key: 'retainedVat' }, { title: 'IGTF', key: 'igtf' }, { title: 'Total', key: 'total' }]"
            hover
            :items="salesBook.rows"
            items-per-page-text="Filas por página"
            no-data-text="Sin registros"
          />
        </v-card>

        <v-card class="pa-4 mb-4" title="Libro de Compras">
          <v-card-actions>
            <v-btn @click="exportBook('purchases')">Excel</v-btn>
            <v-btn @click="printBook('purchases')">PDF / imprimir</v-btn>
          </v-card-actions>

          <v-data-table
            class="custom-table"
            density="comfortable"
            :headers="[{ title: 'Fecha', key: 'date' }, { title: 'Proveedor', key: 'provider' }, { title: 'RIF', key: 'rif' }, { title: 'Compra', key: 'purchaseNumber' }, { title: 'Control', key: 'controlNumber' }, { title: 'Comprobante retención', key: 'withholdingNumber' }, { title: 'Entrega retención', key: 'withholdingDate' }, { title: 'Base', key: 'base' }, { title: 'IVA', key: 'tax' }, { title: 'Total', key: 'total' }]"
            hover
            :items="purchaseBook.rows"
            items-per-page-text="Filas por página"
            no-data-text="Sin registros"
          />
        </v-card>
      </v-window-item>

      <v-window-item value="settings">
        <v-card class="pa-4 mb-4" title="Emisor y parámetros tributarios">
          <v-card-text>
            <v-switch v-model="settings.enabled" color="primary" label="Módulo fiscal habilitado" />
            <v-switch v-model="settings.igtfAgent" color="primary" label="Agente de percepción IGTF" />

            <v-row>
              <v-col cols="12" md="4"><v-text-field v-model="settings.businessName" label="Razón social" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-text-field v-model="settings.rif" label="RIF emisor" variant="solo-filled" /></v-col>
              <v-col cols="12" md="6"><v-text-field v-model="settings.fiscalAddress" label="Domicilio fiscal" variant="solo-filled" /></v-col>
              <v-col cols="12" md="3"><v-select v-model="settings.taxpayerType" :items="['Ordinario', 'Formal']" label="Tipo de contribuyente" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-text-field v-model="settings.generalRate" label="IVA general %" type="number" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-text-field v-model="settings.reducedRate" label="IVA reducido %" type="number" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-text-field v-model="settings.luxuryRate" label="IVA adicional %" type="number" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-text-field v-model="settings.igtfRate" label="IGTF %" type="number" variant="solo-filled" /></v-col>
              <v-col cols="12" md="4"><v-text-field v-model="settings.phone" label="Teléfono" variant="solo-filled" /></v-col>
              <v-col cols="12" md="4"><v-text-field v-model="settings.email" label="Correo" variant="solo-filled" /></v-col>
              <v-col cols="12" md="4"><v-text-field v-model="settings.timezone" label="Zona horaria" variant="solo-filled" /></v-col>
              <v-col cols="12" md="4"><v-text-field v-model="settings.printerName" label="Proveedor / imprenta autorizada" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-text-field v-model="settings.printerRif" label="RIF proveedor" variant="solo-filled" /></v-col>
              <v-col cols="12" md="3"><v-text-field v-model="settings.printerAuthorization" label="Providencia de autorización" variant="solo-filled" /></v-col>
              <v-col cols="12" md="3"><v-text-field v-model="settings.printerAuthorizationDate" label="Fecha de providencia" type="date" variant="solo-filled" /></v-col>
              <v-col cols="12"><v-text-field v-model="settings.legalNotice" label="Leyenda legal validada por el emisor" variant="solo-filled" /></v-col>
            </v-row>

            <v-btn color="primary" :loading="saving" @click="saveSettings">Guardar configuración</v-btn>
          </v-card-text>
        </v-card>

        <v-card class="pa-4 mb-4" title="Series por sucursal y canal">
          <v-card-text>
            <v-row>
              <v-col cols="12" md="3"><v-text-field v-model="seriesForm.branchName" label="Sucursal" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-text-field v-model="seriesForm.code" label="Código de serie" variant="solo-filled" /></v-col>
              <v-col cols="12" md="3"><v-select v-model="seriesForm.channel" :items="['Digital', 'MaquinaFiscal']" label="Canal" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-text-field v-model="seriesForm.controlPrefix" label="Prefijo de control" variant="solo-filled" /></v-col>
              <v-col cols="12" md="2"><v-btn color="primary" @click="addSeries">Crear serie</v-btn></v-col>
            </v-row>

            <v-data-table
              class="custom-table"
              density="comfortable"
              :headers="[{ title: 'Sucursal', key: 'branchName' }, { title: 'Código', key: 'code' }, { title: 'Canal', key: 'channel' }, { title: 'Activa', key: 'active' }]"
              hover
              :items="series"
              items-per-page-text="Filas por página"
              no-data-text="Sin registros"
            />
          </v-card-text>
        </v-card>
      </v-window-item>
    </v-window>
  </v-container>
</template>
