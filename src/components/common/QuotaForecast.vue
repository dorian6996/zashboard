<template>
  <p class="text-base-content/70 text-xs">
    {{ $t('quotaForecast') }} ·
    {{
      !date
        ? $t('quotaCollecting')
        : date === 'after'
          ? $t('quotaAfter')
          : date === 'exhausted'
            ? $t('quotaEmpty')
            : date
    }}
  </p>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { forecast } from '@/helper/quota'
const props = defineProps<{ name: string }>()
const date = computed(() => forecast(props.name))
</script>
