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
  for (const val of ['{', '[2]', 'null', '[["a",42]]', '[]'])
    assert.deepEqual(arrange(items, decode(val)), items)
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
