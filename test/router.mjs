import assert from 'node:assert/strict'
import { isNewerCore, isNewerUI } from '../src/helper/releases.ts'
import { changeSubscription, parseConfig } from '../src/helper/router-yaml.ts'
for (const [v, t, ok] of [
  ['Hetz-261225', 'Hetz-261226', true],
  ['Hetz-261226', 'Hetz-261226', false],
  ['Hetz-261228', 'Hetz-261226', false],
  ['v1.19.0', 'Hetz-261226', false],
])
  assert.equal(isNewerCore(v, t), ok)
assert.ok(isNewerUI('3.9.0', 'v3.10.0'))
assert.ok(!isNewerUI('3.31.0', 'v3.30.0'))
const yaml =
  '# router\nproxy-groups:\n  - name: Main\n    type: select\n    proxies: [DIRECT]\nrules: [MATCH]\nrule-providers:\n  local: {type: inline, payload: [example.test]}\n'
const url = 'https://example.test/sub?q=a%20b'
const added = changeSubscription(yaml, 'Дом', url, [0])
assert.ok(added.includes('# router'))
assert.deepEqual(parseConfig(added).rules, ['MATCH', 'local · example.test'])
assert.equal(parseConfig(added).doc.getIn(['proxy-groups', 0, 'use', 0]), 'Дом')
assert.equal(parseConfig(added).doc.getIn(['proxy-providers', 'Дом', 'url']), url)
assert.throws(() => changeSubscription(added, 'Дом', url))
assert.throws(() => changeSubscription(yaml, '../a', url))
assert.throws(() => changeSubscription(yaml, 'a', 'javascript:alert(1)'))
assert.throws(() =>
  changeSubscription(added.replace('[ DIRECT ]', '[]').replace('[DIRECT]', '[]'), 'Дом'),
)
assert.throws(() => parseConfig('a: 1\na: 2'))
const removed = parseConfig(changeSubscription(added, 'Дом'))
assert.equal(removed.doc.getIn(['proxy-groups', 0, 'use']), undefined)
assert.equal(removed.subscriptions.length, 0)
console.log('router checks passed')

import { readableSource } from '../src/helper/public-rules.ts'
import { applyScene, quotaDate, recordSample, trafficByRule } from '../src/helper/router-stats.ts'
import { editRule } from '../src/helper/router-yaml.ts'
assert.equal(isNewerCore('Hetz-261226', 'Hetz-261226', 1, 2), true)
assert.equal(isNewerCore('Hetz-261226', 'Hetz-261226', 2, 2), false)
const selector = { type: 'Selector', now: 'x', all: ['x', 'y'] }
const picks = ['A', 'B'].map((group) => ({ group, node: 'y' }))
const calls = []
const select = async (group, node) => {
  calls.push(group + node)
  if (group === 'B') throw Error()
}
assert.equal(await applyScene(picks, { A: selector }, select), 'sceneInvalid')
assert.equal(await applyScene(picks, { A: selector, B: selector }, select), 'sceneFailed')
assert.deepEqual(calls, ['Ay', 'By', 'Ax'])
const first = { time: 100, used: 10, total: 50, expire: 0 }
const history = recordSample([first], { ...first, time: 3600100, used: 20 })
assert.equal(quotaDate([first]), undefined)
assert.equal(quotaDate(history), 14400100)
assert.equal(recordSample(history, { ...first, time: 7200100 }).length, 1)
const traffic = trafficByRule([4, 8], (bytes) => ({ rule: 'MATCH', host: 'test', bytes }))
assert.equal(traffic[0].hosts.get('test'), 12)
assert.deepEqual(parseConfig(editRule(added, 1, 'example.org')).rules, [
  'MATCH',
  'local · example.org',
])
assert.throws(() => editRule(added, 0, ''))
assert.equal(
  readableSource('https://github.com/PentiumB/CDN-RuleSet/raw/refs/heads/main/release/oracle.mrs'),
  'https://raw.githubusercontent.com/PentiumB/CDN-RuleSet/main/source/oracle.lst',
)
assert.throws(() => readableSource('http://127.0.0.1'))

for (const [body, key] of [
  ['  - MATCH,,DIRECT', 'yamlFields'],
  ['  - DOMAIN,example.org,DIRECT,', 'yamlFields'],
  ['  - TYPO,test,DIRECT', 'yamlType'],
  ['  MATCH,DIRECT', 'yamlDash'],
  ['  - DOMAIN,test,DIRECT\n    MATCH,DIRECT', 'yamlDash'],
  ['  - MATCH,DIRECT\n - MATCH,DIRECT', 'yamlSyntax'],
  ['  - MATCH,DIRECT\nrules: []', 'yamlDuplicate'],
]) {
  assert.throws(
    () => parseConfig('rules:\n' + body, true),
    (e) => e.message === key && e.offset >= 7,
  )
}
assert.doesNotThrow(() =>
  parseConfig(
    'rules:\n  - AND,((NETWORK,TCP),(DST-PORT,443)),DIRECT\n  - IP-CIDR,10.0.0.0/8,DIRECT,no-resolve\n  - MATCH,DIRECT',
    true,
  ),
)
