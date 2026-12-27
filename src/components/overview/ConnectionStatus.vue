<template>
  <div class="bg-base-200/30 flex flex-col rounded-xl p-4">
    <div class="flex items-center justify-between">
      <div class="text-base-content/60 text-xs font-semibold tracking-wider uppercase">
        {{ $t('latency') }}
      </div>
      <button
        class="btn btn-ghost btn-xs btn-circle"
        :disabled="isTesting"
        :aria-label="$t('latency')"
        @click="getLatency"
      >
        <BoltIcon
          class="h-3.5 w-3.5"
          :class="isTesting ? 'animate-pulse' : ''"
        />
      </button>
    </div>

    <label
      v-if="activeBackend?.type !== 'dae'"
      class="mt-2 flex flex-wrap items-center justify-between gap-1 text-xs"
    >
      <span>{{ $t('otherRoutes') }}</span>
      <select
        class="select select-xs max-w-40"
        v-model="route"
        :disabled="isTesting"
        @change="runRoute"
      >
        <option value="">{{ $t('browserRoute') }}</option>
        <option
          v-for="g in routes"
          :key="g"
          :value="g"
        >
          {{ g }}
        </option>
      </select>
    </label>
    <div class="mt-2 grid grid-cols-2 gap-4">
      <div
        v-for="item in latencyItems"
        :key="item.name"
        class="flex flex-col gap-0.5"
      >
        <div class="flex items-center gap-1.5">
          <span class="text-base-content/70 inline-block w-14 shrink-0 text-xs">
            {{ item.name === 'Yandex' ? $t('yandex') : item.name }}
            <small
              v-if="item.name === 'Yandex'"
              class="block"
              >DIRECT</small
            >
          </span>
          <LatencyChart
            :data="item.values"
            :rounds="ROUNDS"
            class="min-w-0 flex-1"
          />
        </div>
        <div class="flex flex-wrap gap-x-4 text-[11px] tabular-nums">
          <template v-if="item.stats">
            <span
              v-for="stat in item.stats"
              :key="stat.label"
            >
              <span class="text-base-content/40 mr-1">{{ stat.label }}</span>
              <span :class="getColorForLatency(stat.value)">{{ stat.value }}ms</span>
            </span>
          </template>
          <span
            v-else
            class="text-base-content/30"
            >--</span
          >
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  getYandexLatencyAPI,
  getCloudflareLatencyAPI,
  getGithubLatencyAPI,
  getYouTubeLatencyAPI,
} from '@/api/latency'
import {
  latencyRoute as route,
  latencyBusy as isTesting,
  yandexLatency,
  cloudflareLatency,
  githubLatency,
  youtubeLatency,
} from '@/helper/overview'
import { getColorForLatency } from '@/helper'
import { proxyGroupList, proxyMap } from '@/assembly/proxies'
import { activeBackend } from '@/store/setup'
import { autoConnectionCheck } from '@/store/settings'
import { BoltIcon } from '@heroicons/vue/24/outline'
import { computed, onMounted } from 'vue'
import LatencyChart from './LatencyChart.vue'

const routes = computed(() => [
  ...new Set(['DIRECT', ...(proxyMap.value.GLOBAL ? ['GLOBAL'] : []), ...proxyGroupList.value]),
])
const ROUNDS = 10

const targets = [
  { name: 'Yandex', ref: yandexLatency, api: getYandexLatencyAPI },
  { name: 'Cloudflare', ref: cloudflareLatency, api: getCloudflareLatencyAPI },
  { name: 'GitHub', ref: githubLatency, api: getGithubLatencyAPI },
  { name: 'YouTube', ref: youtubeLatency, api: getYouTubeLatencyAPI },
]

const computeStats = (values: number[]) => {
  const ok = values.filter((v) => v > 0).sort((a, b) => a - b)
  if (!ok.length) return null
  const avg = Math.round(ok.reduce((sum, v) => sum + v, 0) / ok.length)
  return [
    { label: 'min', value: ok[0] },
    { label: 'avg', value: avg },
    { label: 'max', value: ok[ok.length - 1] },
  ]
}

const latencyItems = computed(() =>
  targets.map((t) => ({ name: t.name, values: t.ref.value, stats: computeStats(t.ref.value) })),
)

const runRoute = () => {
  void getLatency()
}
const getLatency = async () => {
  if (isTesting.value) return
  const backend = activeBackend.value
  isTesting.value = true
  targets.forEach((t) => (t.ref.value = []))

  try {
    await Promise.all(
      targets.map(async (t) => {
        for (let i = 0; i < ROUNDS; i++) {
          if (backend !== activeBackend.value) return
          const res = await t.api(route.value)
          if (backend !== activeBackend.value) return
          t.ref.value = [...t.ref.value, Math.round(res)]
        }
      }),
    )
  } finally {
    isTesting.value = false
  }
}

onMounted(() => {
  if (autoConnectionCheck.value && targets.every((t) => t.ref.value.length === 0)) {
    getLatency()
  }
})
</script>
