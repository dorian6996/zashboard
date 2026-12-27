import { fetchProxyLatencyAPI } from '@/api/clash'
import { proxyMap } from '@/assembly/proxies/state'
import { activeBackend } from '@/store/setup'

const getLatencyFromUrlAPI = (url: string) => {
  return new Promise<number>((resolve) => {
    const startTime = performance.now()
    const img = document.createElement('img')
    img.src = url + '?_=' + new Date().getTime()
    img.style.display = 'none'
    img.onload = () => {
      const endTime = performance.now()
      img.remove()

      resolve(endTime - startTime)
    }
    img.onerror = () => {
      img.remove()

      resolve(0)
    }

    document.body.appendChild(img)
  })
}

export const getCloudflareLatencyAPI = (route = '') => {
  return measure(route, 'https://www.cloudflare.com/favicon.ico')
}

export const getYouTubeLatencyAPI = (route = '') => {
  return measure(route, 'https://yt3.ggpht.com/favicon.ico')
}

export const getGithubLatencyAPI = (route = '') => {
  return measure(route, 'https://github.githubassets.com/favicon.ico')
}

export const getYandexLatencyAPI = () => measure('DIRECT', 'https://ya.ru/favicon.ico')
async function measure(route: string, url: string) {
  if (!route) return getLatencyFromUrlAPI(url)
  if (!activeBackend.value || activeBackend.value.type === 'dae') return 0
  const direct = proxyMap.value.DIRECT
  if (route === 'DIRECT' && direct && direct.type.toLowerCase() !== 'direct') return 0
  try {
    const { data } = await fetchProxyLatencyAPI(route, url, 5000)
    return Number.isFinite(data.delay) ? data.delay : 0
  } catch {
    return 0
  }
}
