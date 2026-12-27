import { routerInfo } from '@/api/clash'
import DaeLogo from '@/assets/images/dae.jpg'
import HonkLogo from '@/assets/images/honk.svg'
import MetacubexLogo from '@/assets/images/metacubex.jpg'
import { MIHOMO, MIHOMO_CHANNEL } from '@/constant'
import { fetchWithLocalCache } from '@/helper/cache'
import { coreRepo, isHetz, isNewerCore, isNewerUI, uiRepo } from '@/helper/releases'
import { getRequestErrorMessage } from '@/helper/request-error'
import { checkUpgradeCore } from '@/store/settings'
import { activeBackend } from '@/store/setup'
import type { Backend } from '@/types'
import { computed, nextTick, ref } from 'vue'
import { can, core, Core, resetCore } from './backend'
import { fetchCapabilities, resetCapabilities } from './capabilities'
import { driver } from './driver'

export const version = ref()
export const latestRevision = ref(1)
export const latestCore = ref('')
export const latestUI = ref('')
export const isCoreUpdateAvailable = computed(() =>
  isNewerCore(version.value, latestCore.value, routerInfo.value?.revision, latestRevision.value),
)
export const isUIUpdateAvailable = ref(false)
export const zashboardVersion = ref(__APP_VERSION__)

export type BackendProbe = {
  uuid: string
  status: 'probing' | 'connected' | 'failed'
  latency: number
  message: string
}

export const backendProbe = ref<BackendProbe | undefined>()

const detectCore = (versionString: string): Core => {
  if (/\bhonk\b/i.test(versionString)) return Core.Honk
  if (activeBackend.value?.type === 'dae') return Core.Dae
  if (!versionString) return Core.Unknown
  return Core.Mihomo
}

export const coreBrand = computed(() => {
  switch (core.value) {
    case Core.Honk:
      return { logo: HonkLogo, url: 'https://github.com/Glassyiris/honk' }
    case Core.Dae:
      return { logo: DaeLogo, url: 'https://github.com/daeuniverse/dae' }
    default:
      return {
        logo: MetacubexLogo,
        url: isHetz(version.value)
          ? coreRepo + '/releases/latest'
          : MIHOMO_CHANNEL[mihomo.value?.[0] ?? MIHOMO.Meta].url,
      }
  }
})

export const mihomo = computed<[MIHOMO, string] | undefined>(() => {
  if (core.value !== Core.Mihomo) return undefined

  const match = /(alpha-smart|alpha|beta|meta)-?(\w+)/.exec(version.value)
  switch (match?.[1]) {
    case 'alpha':
      return [MIHOMO.Alpha, match[2] ?? version.value]
    case 'alpha-smart':
      return [MIHOMO.Smart, match[2] ?? version.value]
    case 'meta':
      return [MIHOMO.Meta, match[2] ?? version.value]
    default:
      return [MIHOMO.Meta, version.value]
  }
})

export const restartCore = () => driver().system.restartCore()

export const upgradeCore = (channel: 'release' | 'alpha' | 'auto') =>
  driver().system.upgradeCore(channel)

export const upgradeUI = () => driver().system.upgradeUI()

const probeBackendVersion = async (backend: Backend) => {
  const startAt = Date.now()
  let versionString: string

  try {
    versionString = await driver().system.fetchVersion()
  } catch (e) {
    if (activeBackend.value?.uuid === backend.uuid) {
      backendProbe.value = {
        uuid: backend.uuid,
        status: 'failed',
        latency: 0,
        message: getRequestErrorMessage(e),
      }
    }
    throw e
  }

  if (activeBackend.value?.uuid !== backend.uuid) return

  version.value = versionString
  core.value = detectCore(version.value)

  if (backend.type === 'dae') {
    await fetchCapabilities()
  }

  backendProbe.value = {
    uuid: backend.uuid,
    status: 'connected',
    latency: Date.now() - startAt,
    message: '',
  }

  if (!can('coreUpdateCheck') || !checkUpgradeCore.value || backend.disableUpgradeCore) return

  void checkCoreRelease()
}

let probe: Promise<void> = Promise.resolve()

export const coreReady = async () => {
  await nextTick()
  await probe
}

export const probeActiveBackend = () => {
  const backend = activeBackend.value

  resetCore()
  resetCapabilities()
  version.value = ''
  routerInfo.value = undefined
  latestCore.value = ''
  backendProbe.value = backend
    ? { uuid: backend.uuid, status: 'probing', latency: 0, message: '' }
    : undefined

  probe = backend ? probeBackendVersion(backend).catch(() => {}) : Promise.resolve()
  return probe
}

async function latest(repo: string, current: string, required: string[]) {
  const url =
    repo.replace('https://github.com/', 'https://api.github.com/repos/') + '/releases/latest'
  const release = await fetchWithLocalCache<{ tag_name: string; assets: { name: string }[] }>(
    url,
    current,
  )
  if (!required.every((name) => release.assets.some((asset) => asset.name === name)))
    throw new Error('Incomplete release')
  return release
}

export async function checkCoreRelease() {
  const backend = activeBackend.value
  const current = version.value
  if (!backend || !isHetz(current) || backend.disableUpgradeCore) return
  try {
    const { tag_name: tag, assets } = await latest(coreRepo, current + '-router', [
      'hetz-linux-mips',
      'hetz-linux-mipsel',
      'hetz-linux-aarch64',
    ])
    if (
      activeBackend.value === backend &&
      version.value === current &&
      checkUpgradeCore.value &&
      isHetz(tag)
    ) {
      latestRevision.value = Math.max(
        1,
        ...assets.map((a) => Number(/^router-r(\d+)\.json$/.exec(a.name)?.[1] || 1)),
      )
      latestCore.value = tag
    }
  } catch {
    // A failed release lookup must not disconnect the backend.
  }
}

export async function checkUIUpdate() {
  try {
    const { tag_name: tag } = await latest(uiRepo, zashboardVersion.value, ['dist.zip'])
    if (/^v\d+\.\d+\.\d+$/.test(tag)) {
      latestUI.value = tag
      isUIUpdateAvailable.value = isNewerUI(zashboardVersion.value, tag)
    }
  } catch {
    // The locally installed UI remains usable offline.
  }
}
export { routerInfo }
