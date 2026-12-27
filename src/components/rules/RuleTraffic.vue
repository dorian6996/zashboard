<template>
  <button
    class="btn btn-sm shrink-0"
    :title="t('ruleTraffic')"
    :aria-label="t('ruleTraffic')"
    @click="open = true"
  >
    <ChartBarIcon class="size-4" /><span class="hidden lg:inline">{{ t('ruleTraffic') }}</span>
  </button>
  <DialogWrapper
    v-model="open"
    :title="t('ruleTraffic')"
  >
    <div class="flex flex-col gap-3 text-sm">
      <p class="text-base-content/70 text-xs">{{ t('ruleTrafficHint') }}</p>
      <input
        v-model="search"
        class="input input-sm w-full"
        :placeholder="t('search')"
        :aria-label="t('search')"
        type="search"
      />
      <div
        v-if="!filtered.length"
        class="py-4 text-center"
      >
        —
      </div>
      <details
        v-for="row in filtered"
        :key="row.rule"
        class="bg-base-200/50 rounded-xl p-3"
        @toggle="toggle(row.rule, $event)"
      >
        <summary class="cursor-pointer font-medium break-all">
          {{ row.rule }} · {{ prettyBytesHelper(row.bytes) }}
          <span class="text-xs opacity-60">({{ row.count }})</span>
        </summary>
        <template v-if="expanded.has(row.rule)">
          <div
            v-for="[domain, bytes] in top(row.hosts)"
            :key="domain"
            class="mt-2 flex justify-between gap-3 text-xs"
          >
            <span class="break-all">{{ domain }}</span
            ><span class="shrink-0 tabular-nums">{{ prettyBytesHelper(bytes) }}</span>
          </div>
        </template>
      </details>
    </div>
  </DialogWrapper>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChartBarIcon } from '@heroicons/vue/24/outline'
import DialogWrapper from '@/components/common/DialogWrapper.vue'
import { trafficByRule } from '@/helper/router-stats'
import { prettyBytesHelper } from '@/helper/utils'
import { activeConnections, connectionAccessor } from '@/assembly/connections'
const { t } = useI18n()
const open = ref(false),
  search = ref(''),
  expanded = ref(new Set<string>())
function toggle(rule: string, e: Event) {
  if ((e.target as HTMLDetailsElement).open) expanded.value.add(rule)
  else expanded.value.delete(rule)
}
const rows = computed(() => {
  if (!open.value) return []
  const a = connectionAccessor()
  return trafficByRule(activeConnections.value, (c) => ({
    rule: a.rule(c) || '—',
    host: a.hostname(c) || a.destination(c) || '—',
    bytes: a.upload(c) + a.download(c),
  }))
})
const filtered = computed(() =>
  rows.value.filter((r) => r.rule.toLowerCase().includes(search.value.toLowerCase())),
)
const top = (hosts: Map<string, number>) => [...hosts].sort((a, b) => b[1] - a[1]).slice(0, 10)
</script>
