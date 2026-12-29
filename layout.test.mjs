import test from 'node:test'
import assert from 'node:assert/strict'
import {organize} from './layout.ts'

const app = id => ({type:'app', id})
const items = [app('a'), {type:'shortcut'}, app('b'), {type:'machine'}, app('c')]
test('collapse a group at its first member while preserving other tiles', () => {
  assert.deepEqual(organize(items, {Media:['a','b']}), [
    {type:'folder', name:'Media', ids:['a','b']}, items[1], items[3], items[4]
  ])
})

test('expanded folder keeps its toggle and restores native tiles', () => {
  assert.deepEqual(organize(items, {Media:['a','b','missing'], Other:['b']}, 'Media'), [
    {type:'folder', name:'Media', ids:['a','b']}, items[0], items[2], items[1], items[3], items[4]
  ])
})

test('expanded members stay together even across unrelated tiles', () => {
  const tiles = [app('a'), app('z'), app('c')]
  assert.deepEqual(organize(tiles, {Tools:['a','c']}, 'Tools').slice(1), [tiles[0],tiles[2],tiles[1]])
})
