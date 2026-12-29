import { routerInfo } from '@/api/clash'
import { activeBackend } from '@/store/setup'
import axios from 'axios'
import * as ipaddr from 'ipaddr.js'
import { nextTick, ref, shallowRef, watch } from 'vue'

const minute = 60 * 1000
export const routerClients = shallowRef(new Map<string, string>())
let expires: ReturnType<typeof setTimeout> | undefined

export function applyClients(snapshot: unknown, ttl = 15 * minute) {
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

const modePath = '/router/client-sync'
const request = { headers: { 'X-Zashboard': '1' }, timeout: 15000 }
type SyncMode = 'live' | '12h' | 'off'
function valid(value: unknown): value is SyncMode {
  return value === 'live' || value === '12h' || value === 'off'
}
export const syncMode = ref<SyncMode | 'daily'>()
export const syncSaving = ref(false)
export const syncFailed = ref(false)
export const legacySync = ref(false)
let refreshClients: (() => Promise<void>) | undefined
let generation = 0

export async function setSyncMode(value: unknown) {
  if (!valid(value) || !syncMode.value || syncSaving.value || value === syncMode.value) return
  const id = ++generation
  syncSaving.value = true
  syncFailed.value = false
  try {
    const { data } = await axios.put(modePath, { mode: value }, request)
    if (data?.mode !== value) throw new Error()
    if (id !== generation) return
    syncMode.value = value
    if (value === 'off') clearClients()
    else {
      syncSaving.value = false
      void refreshClients?.()
    }
  } catch {
    if (id === generation) syncFailed.value = true
  } finally {
    if (id === generation) syncSaving.value = false
  }
}

function clearClients() {
  clearTimeout(expires)
  routerClients.value = new Map()
}

watch(
  activeBackend,
  (backend, _, cleanup) => {
    if (!backend || backend.type === 'dae') return
    const controller = new AbortController()
    const opts = { signal: controller.signal, timeout: 5000 }
    const refresh = async (check = false) => {
      if (syncSaving.value) return
      const id = ++generation
      try {
        if (check && routerInfo.value?.clientSync) {
          try {
            const { data } = await axios.get(modePath, { ...request, signal: controller.signal })
            if (id !== generation) return
            const mode = data?.mode
            if (!valid(mode) && mode !== 'daily') throw new Error()
            if (mode === 'off' && syncMode.value !== 'off') clearClients()
            syncMode.value = mode
            syncFailed.value = false
          } catch {
            if (id !== generation) return
            syncFailed.value = true
          }
        }
        if (syncMode.value === 'off') return
        const snapshot = await axios.get('/storage/zashboard-clients', opts)
        if (id !== generation) return
        legacySync.value = !syncMode.value && !!snapshot.data?.clients
        if (snapshot.data) applyClients(snapshot.data, 26 * 60 * minute)
      } catch {
        // Standard controllers may not support storage. PTR remains available.
      }
    }
    const stopVersion = watch(
      () => routerInfo.value?.clientSync,
      () => void refresh(true),
    )
    refreshClients = refresh
    void nextTick(() => {
      if (!controller.signal.aborted) void refresh(true)
    })
    const visible = () => {
      if (!document.hidden) void refresh(true)
    }
    document.addEventListener('visibilitychange', visible)
    window.addEventListener('hashchange', visible)
    const timer = setInterval(() => {
      if (!document.hidden && location.hash.startsWith('#/connections')) void refresh()
    }, 30000)
    cleanup(() => {
      document.removeEventListener('visibilitychange', visible)
      window.removeEventListener('hashchange', visible)
      ++generation
      refreshClients = undefined
      syncMode.value = undefined
      syncFailed.value = syncSaving.value = legacySync.value = false
      clearClients()
      stopVersion()
      controller.abort()
      clearInterval(timer)
    })
  },
  { immediate: true },
)
