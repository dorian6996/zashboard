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

export const getCloudflareLatencyAPI = () => {
  return getLatencyFromUrlAPI('https://www.cloudflare.com/favicon.ico')
}

export const getYouTubeLatencyAPI = () => {
  return getLatencyFromUrlAPI('https://yt3.ggpht.com/favicon.ico')
}

export const getGithubLatencyAPI = () => {
  return getLatencyFromUrlAPI('https://github.githubassets.com/favicon.ico')
}

export const getYandexLatencyAPI = async () => {
  if (!activeBackend.value || activeBackend.value.type === 'dae') return 0
  const direct = proxyMap.value.DIRECT
  if (direct && direct.type.toLowerCase() !== 'direct') return 0
  try {
    const { data } = await fetchProxyLatencyAPI('DIRECT', 'https://ya.ru/favicon.ico', 5000)
    return Number.isFinite(data.delay) ? data.delay : 0
  } catch {
    return 0
  }
}
