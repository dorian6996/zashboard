<template>
  <DialogWrapper
    v-if="isReady"
    v-model="modalValue"
    box-class="max-w-2xl"
    :title="$t('updateConfigs')"
  >
    <div class="flex flex-col gap-4 p-2">
      <RouterConfig
        ref="editor"
        v-model="configPayload"
      />
      <details v-if="!configPayload">
        <summary class="cursor-pointer text-sm">{{ $t('configFilePath') }}</summary>
        <input
          class="input input-sm mt-2 w-full"
          type="text"
          v-model="configPath"
          :aria-label="$t('configFilePath')"
          :placeholder="$t('configFilePathPlaceholder')"
        />
      </details>
      <div class="setting-item">
        <label class="label cursor-pointer gap-2">
          <span class="text-sm">{{ $t('forceUpdate') }}</span>
          <input
            class="toggle"
            type="checkbox"
            v-model="forceUpdate"
          />
        </label>
      </div>

      <button
        class="btn btn-primary btn-sm"
        :disabled="isUpdating || (configPayload ? !editor?.valid : !configPath)"
        @click="handleUpdateConfigs"
      >
        <span
          v-if="isUpdating"
          class="loading loading-spinner loading-md"
        ></span>
        {{ $t('yamlApply') }}
      </button>
    </div>
  </DialogWrapper>
</template>

<script setup lang="ts">
import DialogWrapper from '../../common/DialogWrapper.vue'
import { loadConfigs } from '@/assembly/config'
import { notifyActionPending, showNotification } from '@/helper/notification'
import { notifyRequestError } from '@/helper/request-error'
import { fetchConfigs } from '@/assembly/config'
import { fetchProxies } from '@/assembly/proxies'
import { fetchRules } from '@/assembly/rules'
import { onMounted, ref, defineAsyncComponent, watch } from 'vue'
import { activeBackend } from '@/store/setup'
import { i18n } from '@/i18n'
const RouterConfig = defineAsyncComponent(() => import('./RouterConfig.vue'))
const editor = ref<{ valid: boolean }>()

const modalValue = defineModel<boolean>()

const isReady = ref(false)
onMounted(() => {
  isReady.value = true
})

const configPath = ref('')
const configPayload = ref('')
const forceUpdate = ref(false)
const isUpdating = ref(false)

watch(activeBackend, () => {
  modalValue.value = false
})
watch(modalValue, (open) => {
  if (!open) {
    configPath.value = configPayload.value = ''
    forceUpdate.value = false
  }
})
const reloadAll = () => {
  fetchConfigs()
  fetchRules()
  fetchProxies()
}

const handleUpdateConfigs = async () => {
  if (
    isUpdating.value ||
    (configPayload.value && !editor.value?.valid) ||
    !window.confirm(i18n.global.t('yamlConfirmApply'))
  )
    return
  isUpdating.value = true
  const notifyKey = notifyActionPending('updateConfigs')
  try {
    await loadConfigs(
      { path: configPayload.value ? '' : configPath.value, payload: configPayload.value },
      forceUpdate.value,
    )
    reloadAll()
    modalValue.value = false
    showNotification({
      key: notifyKey,
      content: 'updateConfigsSuccess',
      type: 'alert-success',
    })
  } catch (e) {
    notifyRequestError(e, notifyKey)
  } finally {
    isUpdating.value = false
  }
}
</script>
