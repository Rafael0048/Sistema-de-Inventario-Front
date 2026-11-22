<script setup>
  import { ref } from 'vue'
  import { useAuthStore } from '../stores/authStore'
  const loading = ref(false)
  const authStore = useAuthStore()
  const user = ref({
    userName: '',
    password: '',
  })
  const errorAuth = ref('')
  async function loginUser () {
    try {
      loading.value = true
      const response = await authStore.loginUser(user.value)
      loading.value = false
    } catch (error) {
      errorAuth.value = error.message
      loading.value = false
    }
  }
</script>
<template>
  <div class="d-flex justify-center align-center h-100">

    <v-card class="pa-6" width="400">

      <v-card-item class="text-center">
        <v-card-title class="text-h5 mb-4">Iniciar Sesión</v-card-title>
      </v-card-item>

      <v-card-text>
        <v-form>
          <v-label text="Usuario" />

          <v-text-field
            v-model="user.userName"
            class="mb-2"
            placeholder="Usario048"
            variant="solo-filled"
          />

          <v-label text="Contraseña" />

          <v-text-field
            v-model="user.password"
            class="mb-4"
            placeholder="123456"
            type="password"
            variant="solo-filled"
          />

          <p v-if="errorAuth" class="text-error text-body-2 mb-4 text-center">
            {{ errorAuth }}
          </p>

          <v-btn
            block
            color="primary"
            :loading="loading"
            size="large"
            @click="loginUser()"
          >
            Iniciar Sesión
          </v-btn>
        </v-form>
      </v-card-text>

    </v-card>
  </div>
</template>

<style scoped>

</style>
