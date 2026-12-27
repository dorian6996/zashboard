import { useStorage } from '@/composables/use-storage'
import { activeUuid } from '@/store/setup'
import type { ProxyProvider } from '@/types'
import { quotaDate, recordSample, type Sample } from './router-stats'

const samples = useStorage<Record<string, Sample[]>>('cache/quota-samples', {})
const key = (name: string) => JSON.stringify([activeUuid.value, name])
export function recordQuotas(providers: ProxyProvider[]) {
  if (!activeUuid.value) return
  for (const { subscriptionInfo: info, name, updatedAt } of providers) {
    if (!info?.Total) continue
    const previous = samples.value[key(name)] ?? []
    const next = recordSample(previous, {
      used: (info.Download ?? 0) + (info.Upload ?? 0),
      total: info.Total,
      time: Date.parse(updatedAt),
      expire: info.Expire ?? 0,
    })
    if (next !== previous) samples.value[key(name)] = next
  }
}
export function forecast(name: string) {
  const history = samples.value[key(name)] ?? []
  const time = quotaDate(history)
  const last = history.at(-1)
  if (!last || !time) return
  if (last.used >= last.total) return 'exhausted'
  if (last.expire > 0 && time > last.expire * 1000) return 'after'
  return new Date(time).toLocaleDateString()
}
