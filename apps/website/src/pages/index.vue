<script setup lang="ts">
import { useRouter } from 'vue-router'

definePage({
  meta: {
    requiresAuth: false,
  },
})

const router = useRouter()
router.replace('/home')
</script>

<template>
  <div />
</template>
