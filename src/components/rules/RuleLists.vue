<template>
  <button
    class="btn btn-circle btn-sm"
    :title="t('ruleContents')"
    :aria-label="t('ruleContents')"
    @click="open = true"
  >
    <Bars3Icon class="size-4" />
  </button>
  <DialogWrapper
    v-model="open"
    :title="t('ruleContents')"
  >
    <div
      v-if="open"
      class="flex flex-col gap-3 text-sm"
    >
      <select
        class="select select-sm w-full"
        v-model="chosen"
        :aria-label="t('ruleProvider')"
      >
        <option
          value=""
          disabled
        >
          {{ t('ruleProvider') }}
        </option>
        <option
          v-for="group in ruleProviderList"
          :key="group.name"
          :value="group.name"
        >
          {{ group.name }} · {{ group.ruleCount }}
        </option>
      </select>
      <p class="text-xs opacity-70">{{ t('ruleSourceHint') }}</p>
      <div
        v-if="busy"
        class="loading loading-spinner mx-auto"
      ></div>
      <p
        v-else-if="failed"
        role="status"
      >
        {{ t('noRuleSource') }}
      </p>
      <template v-else-if="chosen">
        <input
          v-model="query"
          type="search"
          class="input input-sm w-full"
          :placeholder="t('search')"
          :aria-label="t('search')"
        />
        <div class="flex items-center justify-between gap-2 text-xs">
          <span>{{ matched.length }} / {{ lines.length }}</span>
          <a
            class="link"
            v-if="source"
            :href="source"
            target="_blank"
            rel="noreferrer"
            >{{ t('ruleSource') }}</a
          >
        </div>
        <ul
          class="max-h-[42dvh] overflow-y-auto font-mono text-xs"
          :key="query + chosen"
        >
          <li
            v-for="(line, index) in matched.slice(0, limit)"
            :key="index"
            class="py-1 break-all"
          >
            {{ line }}
          </li>
          <li v-if="matched.length > limit">
            <button
              class="btn btn-sm w-full"
              @click="limit += 100"
            >
              {{ t('moreRules') }}
            </button>
          </li>
        </ul>
      </template>
    </div>
  </DialogWrapper>
</template>
<script setup lang="ts">
import { Bars3Icon } from '@heroicons/vue/24/outline'
import { computed, ref, watch, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import DialogWrapper from '@/components/common/DialogWrapper.vue'
import { ruleProviderList } from '@/assembly/rules'
import { activeUuid } from '@/store/setup'
const { t } = useI18n()
const open = ref(false),
  chosen = ref(''),
  query = ref(''),
  source = ref('')
const lines = shallowRef<string[]>([]),
  busy = ref(false),
  failed = ref(false),
  limit = ref(100)
const matched = computed(() => {
  const term = query.value.trim().toLowerCase()
  return term ? lines.value.filter((line) => line.toLowerCase().includes(term)) : lines.value
})
watch(query, () => (limit.value = 100))
watch(activeUuid, () => (open.value = false))
watch(open, () => (chosen.value = ''))
watch(chosen, async (name, _, cleanup) => {
  lines.value = []
  query.value = source.value = ''
  failed.value = busy.value = false
  if (!name) return
  const abort = new AbortController()
  const timeout = setTimeout(() => abort.abort(), 15000)
  let current = true
  cleanup(() => {
    current = false
    abort.abort()
    clearTimeout(timeout)
  })
  busy.value = true
  try {
    const { publicRules } = await import('@/helper/public-rules')
    const result = await publicRules(name, abort.signal)
    if (current) {
      lines.value = result.lines
      source.value = result.url
    }
  } catch {
    if (current) failed.value = true
  } finally {
    clearTimeout(timeout)
    if (current) busy.value = false
  }
})
</script>
