export const coreRepo = 'https://github.com/dorian6996/LindenVale'
export const uiRepo = 'https://github.com/dorian6996/zashboard'
export const uiArchive = uiRepo + '/releases/latest/download/dist.zip'
export const isHetz = (v: string) => /^Hetz-\d{6}$/.test(v)
export const isNewerCore = (current: string, tag: string, installed = 1, revision = 1) =>
  isHetz(current) && isHetz(tag) && (tag > current || (tag === current && revision > installed))
export function isNewerUI(current: string, tag: string) {
  if (!/^v\d+\.\d+\.\d+$/.test(tag)) return false
  const a = current.split('.').map(Number)
  const b = tag.slice(1).split('.').map(Number)
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return b[i] > a[i]
  return false
}
