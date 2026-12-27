type Group = { type: string; now?: string; all?: string[] }
export type PickNode = { group: string; node: string }
export function scenePlan(picks: PickNode[], groups: Record<string, Group>) {
  return picks.map(({ group, node }) => {
    const current = groups[group]
    return {
      group,
      node,
      previous: current?.now,
      valid:
        !!current?.now &&
        current.type.toLowerCase() === 'selector' &&
        !!current.all?.includes(node),
    }
  })
}

export async function applyScene(
  picks: PickNode[],
  groups: Record<string, Group>,
  select: (g: string, n: string) => Promise<void>,
) {
  const plan = scenePlan(picks, groups)
  if (!plan.length || plan.some((p) => !p.valid)) return 'sceneInvalid'
  const changed: PickNode[] = []
  try {
    for (const { group, node, previous } of plan) {
      if (previous === node) continue
      await select(group, node)
      changed.push({ group, node: previous! })
    }
    return 'sceneApplied'
  } catch {
    let restored = true
    for (const { group, node } of changed.reverse()) {
      try {
        await select(group, node)
      } catch {
        restored = false
      }
    }
    return restored ? 'sceneFailed' : 'scenePartial'
  }
}

export type Sample = { time: number; used: number; total: number; expire: number }
export function recordSample(previous: Sample[], next: Sample) {
  const last = previous.at(-1)
  if (
    !Object.values(next).every(Number.isFinite) ||
    next.time <= 0 ||
    next.total <= 0 ||
    next.used < 0
  )
    return previous
  if (last && next.time <= last.time) return previous
  if (last && (next.used < last.used || next.total !== last.total || next.expire !== last.expire))
    return [next]
  return [...previous.filter((s) => next.time - s.time <= 30 * 86400000), next].slice(-64)
}
export function quotaDate(history: Sample[]) {
  const first = history[0],
    last = history.at(-1)
  if (!last || !first) return
  if (last.used >= last.total) return last.time
  const elapsed = last.time - first.time
  if (elapsed < 3600000 || last.used <= first.used) return
  const projected = last.time + (elapsed * (last.total - last.used)) / (last.used - first.used)
  if (!Number.isFinite(projected) || projected > 8.64e15) return
  return projected
}
export function trafficByRule<T>(
  rows: T[],
  read: (row: T) => { rule: string; host: string; bytes: number },
) {
  const rules = new Map<string, { bytes: number; count: number; hosts: Map<string, number> }>()
  for (const row of rows) {
    const { rule, host, bytes } = read(row)
    let item = rules.get(rule)
    if (!item) {
      item = { bytes: 0, count: 0, hosts: new Map() }
      rules.set(rule, item)
    }
    item.bytes += bytes
    item.count++
    item.hosts.set(host, (item.hosts.get(host) ?? 0) + bytes)
  }
  return Array.from(rules, ([rule, value]) => ({ rule, ...value })).sort(
    (a, b) => b.bytes - a.bytes,
  )
}
