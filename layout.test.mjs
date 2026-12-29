import test from 'node:test'
import assert from 'node:assert/strict'
import { organize } from './layout.ts'

const app = (id) => ({ type: 'app', id })
const items = [app('a'), { type: 'shortcut' }, app('b'), { type: 'machine' }, app('c')]
test('collapse a group at its first member while preserving other tiles', () => {
  assert.deepEqual(organize(items, { Media: ['a', 'b'] }), [
    { type: 'folder', name: 'Media', ids: ['a', 'b'] },
    items[1],
    items[3],
    items[4],
  ])
})

test('expanded folder keeps its toggle and restores native tiles', () => {
  assert.deepEqual(organize(items, { Media: ['a', 'b', 'missing'], Other: ['b'] }, 'Media'), [
    { type: 'folder', name: 'Media', ids: ['a', 'b'] },
    items[0],
    items[2],
    items[1],
    items[3],
    items[4],
  ])
})

test('expanded members stay together even across unrelated tiles', () => {
  const tiles = [app('a'), app('z'), app('c')]
  assert.deepEqual(organize(tiles, { Tools: ['a', 'c'] }, 'Tools').slice(1), [tiles[0], tiles[2], tiles[1]])
})
import { arrange, decode, move } from './layout.ts'
test('no preferences and corrupt storage leave all tiles intact', () => {
  for (const val of ['{', '[2]', 'null', '[["a",42]]', '[]']) assert.deepEqual(arrange(items, decode(val)), items)
})
test('hidden apps, unknown apps and empty groups never generate tiles', () => {
  assert.deepEqual(
    arrange(items, [
      ['a', '#'],
      ['missing', 'Folder'],
    ]),
    items.slice(1),
  )
})
test('folder names are data, first duplicate wins, new apps appear', () => {
  const p = decode(
    JSON.stringify([
      ['b', '__proto__'],
      ['a', 'Work'],
      ['b', '#'],
    ]),
  )
  assert.deepEqual(
    arrange(items, p).map((x) => x.name ?? x.type),
    ['__proto__', 'Work', 'shortcut', 'machine', 'app'],
  )
  assert.deepEqual(arrange(items, p, 'unknown'), arrange(items, p))
})
test('reorder without mutating saved rows', () => {
  const rows = [
    ['a', ''],
    ['b', 'Work'],
  ]
  assert.deepEqual(move(rows, 1, 0), [rows[1], rows[0]])
  assert.equal(rows[0][0], 'a')
})
import * as enhanced from './layout.ts'
test('arrow targets skip hidden rows and stop at visible boundaries', () => {
  const rows = [['x', '#'], ['a', ''], ['y', '#'], ['b', 'Work'], ['z', '#']]
  const target = (i, d) => enhanced.arrowTarget(rows, i, d)
  assert.equal(target(1, 1), 3)
  assert.equal(target(3, -1), 1)
  assert.equal(target(1, -1), -1)
  assert.equal(target(3, 1), -1)
  assert.deepEqual(arrange(items, move(rows, 1, target(1, 1))).slice(0, 2), [
    { type: 'folder', name: 'Work', ids: ['b'] }, app('a'),
  ])
})
test('drag into an unused folder without changing hidden items or colliding', () => {
  const rows = [
    ['a', ''],
    ['b', ''],
    ['c', 'Folder'],
    ['x', '#'],
  ]
  assert.deepEqual(enhanced.groupRows?.(rows, 'a', 'b'), [
    ['a', 'Folder 2'],
    ['b', 'Folder 2'],
    ['c', 'Folder'],
    ['x', '#'],
  ])
  assert.deepEqual(enhanced.groupRows(rows, 'b', 'c')[1], ['b', 'Folder'])
  assert.deepEqual(enhanced.groupRows(rows, 'x', 'a'), rows)
})
test('only accept validated documents belonging to the current account', () => {
  const doc = JSON.stringify({ version: 2, user: 'u', rows: [['a', 'Games']] })
  assert.deepEqual(enhanced.parseDoc(doc, 'u'), [['a', 'Games']])
  assert.throws(() => enhanced.parseDoc(doc, 'v'))
  for (const rows of [
    [['a', 1]],
    [
      ['a', ''],
      ['a', ''],
    ],
    null,
  ])
    assert.throws(() => enhanced.parseDoc(JSON.stringify({ version: 2, user: 'u', rows }), 'u'))
})
test('editing requires a snapshot and stays bound to its original revision', async () => {
  const tags = []
  const save = async (_, tag) => tags.push(tag)
  assert.equal(enhanced.bindSave(undefined, save), undefined)
  const initial = enhanced.bindSave({ rows: [], tag: null }, save)
  assert.equal(typeof initial, 'function')
  const snapshot = { rows: [], tag: '"first"' }
  const edit = enhanced.bindSave(snapshot, save)
  snapshot.tag = '"newer"'
  await initial([])
  await edit([])
  assert.deepEqual(tags, [null, '"first"'])
})
test('layout limit counts UTF-8 bytes before upload', async () => {
  const rows = [['界'.repeat(21000), '']]
  const body = JSON.stringify({ version: 2, user: 'u', rows })
  const exact = body + ' '.repeat(65536 - Buffer.byteLength(body))
  assert.deepEqual(enhanced.parseDoc(exact, 'u'), rows)
  assert.throws(() => enhanced.parseDoc(exact + ' ', 'u'), /Oversized layout/)
  const store = enhanced.storage('u', '/Home', async () => '', () => assert.fail('upload started'))
  await assert.rejects(store.save([['界'.repeat(22000), '']], null), /Oversized layout/)
})
test('reject weak revisions, use no-clobber for initial creation', () => {
  assert.throws(() => enhanced.guard('W/"weak"'))
  assert.throws(() => enhanced.guard('*'))
  assert.deepEqual(enhanced.guard(null), { collision: 'error', headers: {} })
  assert.deepEqual(enhanced.guard('"abc"'), { collision: 'replace', headers: { 'If-Match': '"abc"' } })
})
test('drag state is scoped to the current account',()=>{
 const a=enhanced.dragSession('a');a.current='media'
 const b=enhanced.dragSession('b');assert.equal(b.current,'');assert.equal(a.current,'media')
})
test('a rejected save refreshes before reporting a conflict without retrying',async()=>{
 const log=[]
 await assert.rejects(enhanced.saveWithRefresh(async()=>{log.push('write');throw Error('conflict')},async()=>{log.push('read')}),/conflict/)
 assert.deepEqual(log,['write','read'])
})
test('mobile grouping accepts folder or app targets without mutating the draft',()=>{
 const rows=[['a',''],['b','Media'],['c','Media'],['d',''],['e','#']]
 assert.deepEqual(enhanced.pair(rows,'a','b')[0],['a','Media'])
 assert.deepEqual(enhanced.pair(rows,'a','d')[3],['d','Folder'])
 for(const [a,b] of [['a','a'],['b','a'],['a','e'],['e','a'],['a','missing'],['a','']]) assert.equal(enhanced.pair(rows,a,b),rows)
 assert.equal(rows[0][1],'')
})
