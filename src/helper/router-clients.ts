import { resolveClientHostname } from '@/store/settings'
import { activeBackend } from '@/store/setup'
import axios from 'axios'
import * as ipaddr from 'ipaddr.js'
import { nextTick, shallowRef, watch } from 'vue'

const ttl = 15 * 60 * 1000
export const routerClients = shallowRef(new Map<string, string>())
let expires: ReturnType<typeof setTimeout> | undefined

export function applyClients(snapshot: unknown) {
  if (!snapshot || typeof snapshot !== 'object') return false
  const { updated, clients } = snapshot as Record<string, unknown>
  if (
    typeof updated !== 'number' ||
    !clients ||
    typeof clients !== 'object' ||
    Array.isArray(clients)
  )
    return false
  const remaining = updated * 1000 + ttl - Date.now()
  if (!(remaining > 0 && remaining <= ttl + 60000)) return false
  const names = new Map<string, string>()
  for (const [ip, name] of Object.entries(clients)) {
    if (!ipaddr.isValid(ip) || typeof name !== 'string' || name.length > 128 || !name.trim())
      return false
    names.set(ip, name.trim())
  }
  clearTimeout(expires)
  routerClients.value = names
  expires = setTimeout(() => (routerClients.value = new Map()), remaining)
  return true
}

watch(
  [activeBackend, resolveClientHostname],
  ([backend, enabled], _, cleanup) => {
    if (!enabled || !backend?.password || backend.type === 'dae') return
    const controller = new AbortController()
    const refresh = async () => {
      try {
        const { data } = await axios.get('/storage/zashboard-clients', {
          signal: controller.signal,
          timeout: 5000,
        })
        if (!controller.signal.aborted && data) applyClients(data)
      } catch {
        // Standard controllers may not support storage. PTR remains available.
      }
    }
    void nextTick(refresh)
    const timer = setInterval(refresh, 300000)
    cleanup(() => {
      controller.abort()
      clearInterval(timer)
    })
  },
  { immediate: true },
)

watch([activeBackend, resolveClientHostname], () => {
  clearTimeout(expires)
  routerClients.value = new Map()
})
