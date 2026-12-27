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
