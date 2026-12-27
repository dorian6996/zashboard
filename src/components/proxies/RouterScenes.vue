<template>
  <button
    class="btn btn-sm shrink-0"
    :aria-label="t('scenes')"
    :title="t('scenes')"
    @click="open = true"
  >
    <RectangleStackIcon class="size-4" /><span class="hidden lg:inline">{{ t('scenes') }}</span>
  </button>
  <DialogWrapper
    v-model="open"
    :title="t('scenes')"
  >
    <div class="flex flex-col gap-3 text-sm">
      <p class="text-base-content/70">{{ t('sceneHint') }}</p>
      <div
        v-if="items.length"
        class="flex flex-wrap gap-2"
      >
        <button
          v-for="item in items"
          :key="item.name"
          class="btn btn-sm"
          :class="chosen === item.name && 'btn-primary'"
          @click="choose(item.name)"
          :disabled="busy"
        >
          {{ item.name }}
        </button>
        <button
          class="btn btn-sm"
          :disabled="busy"
          @click="choose('')"
        >
          + {{ t('sceneNew') }}
        </button>
      </div>
      <template v-if="scene">
        <div
          v-for="p in plan"
          :key="p.group"
          class="flex flex-wrap justify-between gap-2"
          :class="!p.valid && 'text-error'"
        >
          <span>{{ p.group }}</span
          ><span>{{ p.previous ?? '—' }} → {{ p.node }}</span>
        </div>
        <div class="flex justify-between">
          <button
            class="btn btn-sm btn-ghost text-error"
            :disabled="busy"
            @click="remove"
          >
            {{ t('delete') }}
          </button>
          <button
            class="btn btn-sm btn-primary"
            :disabled="busy || plan.some((p) => !p.valid)"
            @click="apply"
          >
            {{ t('apply') }}
          </button>
        </div>
        <p
          v-if="plan.some((p) => !p.valid)"
          class="text-error"
        >
          {{ t('sceneInvalid') }}
        </p>
      </template>
      <template v-else>
        <input
          class="input input-sm w-full"
          v-model="name"
          :placeholder="t('sceneName')"
          :aria-label="t('sceneName')"
          maxlength="48"
        />
        <label
          v-for="p in groups"
          :key="p.group"
          class="flex items-center gap-2"
        >
          <input
            class="checkbox checkbox-sm"
            type="checkbox"
            v-model="checked"
            :value="p.group"
          />
          <span class="min-w-0 flex-1 truncate">{{ p.group }}</span
          ><span class="max-w-1/2 truncate opacity-70">{{ p.node }}</span>
        </label>
        <button
          class="btn btn-primary btn-sm"
          :disabled="
            !name.trim() ||
            items.some((s) => s.name === name.trim()) ||
            !checked.length ||
            items.length >= 20
          "
          @click="save"
        >
          {{ t('save') }}
        </button>
      </template>
      <span
        role="status"
        v-if="status"
        >{{ t(status) }}</span
      >
    </div>
  </DialogWrapper>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RectangleStackIcon } from '@heroicons/vue/24/outline'
import DialogWrapper from '@/components/common/DialogWrapper.vue'
import { proxyGroupList, proxyMap, fetchProxies } from '@/assembly/proxies'
import { driver } from '@/assembly/driver'
import { activeUuid, activeBackend } from '@/store/setup'
import { useStorage } from '@/composables/use-storage'
import { applyScene, scenePlan, type PickNode } from '@/helper/router-stats'
const { t } = useI18n()
const saved = useStorage<Record<string, { name: string; picks: PickNode[] }[]>>(
  'config/router-scenes',
  {},
)
const items = computed(() => saved.value[activeUuid.value] ?? [])
const name = ref(''),
  chosen = ref(''),
  open = ref(false),
  busy = ref(false),
  checked = ref<string[]>([]),
  status = ref('')
const groups = computed(() =>
  proxyGroupList.value
    .filter((g) => proxyMap.value[g]?.type.toLowerCase() === 'selector' && proxyMap.value[g].now)
    .map((group) => ({ group, node: proxyMap.value[group].now! })),
)
const scene = computed(() => items.value.find((s) => s.name === chosen.value))
const plan = computed(() => scenePlan(scene.value?.picks ?? [], proxyMap.value))
watch(activeUuid, () => {
  open.value = false
})
watch(open, () => {
  name.value = chosen.value = status.value = ''
  checked.value = groups.value.map((p) => p.group)
})
function choose(value: string) {
  chosen.value = value
  status.value = ''
}
function save() {
  const picks = groups.value.filter((p) => checked.value.includes(p.group))
  if (!picks.length) return
  chosen.value = name.value.trim()
  saved.value[activeUuid.value] = [...items.value, { name: chosen.value, picks }]
  name.value = ''
}
function remove() {
  if (!window.confirm(t('delete') + ' «' + chosen.value + '»?')) return
  saved.value[activeUuid.value] = items.value.filter((s) => s.name !== chosen.value)
  chosen.value = status.value = ''
}
async function apply() {
  const backend = activeBackend.value
  if (!scene.value || busy.value || !backend) return
  const picks = scene.value.picks
  busy.value = true
  try {
    await fetchProxies()
    if (activeBackend.value !== backend) return
    status.value = await applyScene(picks, proxyMap.value, async (group, node) => {
      if (activeBackend.value !== backend) throw new Error()
      await driver().proxies.select(group, node)
    })
  } catch {
    status.value = 'sceneFailed'
  } finally {
    busy.value = false
    void fetchProxies().catch(() => {})
  }
}
</script>
