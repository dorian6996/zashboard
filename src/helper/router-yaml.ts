import { isMap, isScalar, isSeq, parseDocument } from 'yaml'

export function parseConfig(text: string) {
  if (!text || text.length > 2_000_000) throw new Error()
  const doc = parseDocument(text, { prettyErrors: false })
  if (!isMap(doc.contents) || doc.errors.length || doc.warnings.length) throw new Error()
  const providers = doc.get('proxy-providers')
  if (providers !== undefined && !isMap(providers)) throw new Error()
  const subscriptions: string[] = []
  if (isMap(providers))
    for (const { key, value } of providers.items) {
      if (!isScalar(key) || typeof key.value !== 'string') throw new Error()
      if (isMap(value) && value.get('type') === 'http') subscriptions.push(key.value)
    }
  const groups = doc.get('proxy-groups')
  if (groups !== undefined && !isSeq(groups)) throw new Error()
  const groupNames = isSeq(groups)
    ? groups.items.map((group) => {
        if (!isMap(group) || typeof group.get('name') !== 'string') throw new Error()
        return group.get('name') as string
      })
    : []
  const rules: string[] = []
  const entries: { value: string }[] = []
  function collect(value: unknown, prefix = '') {
    if (isSeq(value))
      for (const item of value.items) {
        if (isScalar(item) && typeof item.value === 'string') {
          rules.push(prefix + item.value)
          entries.push(item as { value: string })
        }
      }
  }
  collect(doc.get('rules'))
  const sets = doc.get('rule-providers')
  if (isMap(sets))
    for (const { key, value } of sets.items) {
      if (isScalar(key) && isMap(value)) collect(value.get('payload'), String(key.value) + ' · ')
    }
  return { doc, subscriptions, groupNames, rules, entries }
}

export function changeSubscription(
  text: string,
  name: string,
  url?: string,
  selected: number[] = [],
) {
  const { doc, subscriptions, groupNames } = parseConfig(text)
  const path = ['proxy-providers', name]
  if (url !== undefined) {
    if (
      !/^[\p{L}\p{N}_-][\p{L}\p{N}_. -]{0,63}$/u.test(name) ||
      doc.hasIn(path) ||
      ['__proto__', 'constructor', 'prototype'].includes(name)
    )
      throw new Error()
    const endpoint = new URL(url)
    if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || /\s/.test(url))
      throw new Error()
    const file = './proxy-providers/' + name + '.yaml'
    const providers = doc.get('proxy-providers')
    if (
      isMap(providers) &&
      providers.items.some(({ value }) => isMap(value) && value.get('path') === file)
    )
      throw new Error()
    if (!providers) doc.set('proxy-providers', doc.createNode({}))
    doc.setIn(path, doc.createNode({ type: 'http', url, path: file, interval: 3600 }))
  } else {
    if (!subscriptions.includes(name)) throw new Error()
    doc.deleteIn(path)
  }
  groupNames.forEach((_, i) => {
    const key = ['proxy-groups', i, 'use']
    const use = doc.getIn(key)
    if (use !== undefined && !isSeq(use)) throw new Error()
    if (url !== undefined) {
      if (!selected.includes(i)) return
      if (isSeq(use)) {
        if (!use.items.some((item) => isScalar(item) && item.value === name)) use.add(name)
      } else doc.setIn(key, doc.createNode([name]))
    } else if (isSeq(use)) {
      const kept = use.items.filter((item) => !isScalar(item) || item.value !== name)
      if (kept.length === use.items.length) return
      if (kept.length) use.items = kept
      else {
        const group = doc.getIn(['proxy-groups', i])
        const proxies = doc.getIn(['proxy-groups', i, 'proxies'])
        if (
          !(isSeq(proxies) && proxies.items.length) &&
          !(
            isMap(group) &&
            (group.get('include-all') === true || group.get('include-all-providers') === true)
          )
        )
          throw new Error()
        doc.deleteIn(key)
      }
    }
  })
  const result = doc.toString({ lineWidth: 0 })
  parseConfig(result)
  return result
}

export function editRule(text: string, index: number, value: string) {
  const { doc, entries } = parseConfig(text)
  const entry = entries[index]
  if (!entry || !value.trim() || /[\r\n]/.test(value)) throw Error()
  entry.value = value.trim()
  const result = doc.toString({ lineWidth: 0 })
  parseConfig(result)
  return result
}
