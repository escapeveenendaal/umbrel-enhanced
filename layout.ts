type Tile = { type: 'app'; id: string } | { type: 'machine' | 'shortcut' }
type Folder = { type: 'folder'; name: string; ids: string[] }

// Only process tiles already authorized and sorted by the desktop.
export function organize<T extends Tile>(
  items: readonly T[],
  groups: Record<string, readonly string[]>,
  expanded?: string,
) {
  const result: (T | Folder)[] = []
  const members: T[] = []
  const folders = new Map<string, Folder>()
  for (const item of items) {
    const id = item.type === 'app' ? item.id : undefined
    const name = id && Object.keys(groups).find((key) => groups[key].includes(id))
    if (!name || !id) {
      result.push(item)
      continue
    }
    let folder = folders.get(name)
    if (!folder) {
      folder = { type: 'folder', name, ids: [] }
      folders.set(name, folder)
      result.push(folder)
    }
    folder.ids.push(id)
    if (expanded === name) members.push(item)
  }
  const open = expanded && folders.get(expanded)
  if (open) result.splice(result.indexOf(open) + 1, 0, ...members)
  return result
}
export type Row = [string, string]
export function decode(raw: string): Row[] {
  try {
    const data: unknown = JSON.parse(raw)
    if (!Array.isArray(data)) return []
    const rows = new Map<string, string>()
    for (const pair of data) {
      if (!Array.isArray(pair) || pair.length !== 2) return []
      const [id, group] = pair
      if (typeof id !== 'string' || !id || typeof group !== 'string' || group.length > 32) return []
      if (!rows.has(id)) rows.set(id, group)
    }
    return Array.from(rows)
  } catch {
    return []
  }
}
export function arrowTarget(rows: Row[], from: number, direction: -1 | 1) {
  let i = from + direction
  while (rows[i]?.[1] === '#') i += direction
  return rows[i] ? i : -1
}
export function move(rows: Row[], from: number, to: number) {
  const next = rows.slice()
  if (from >= 0 && to >= 0 && from < rows.length && to < rows.length) next.splice(to, 0, ...next.splice(from, 1))
  return next
}
export function arrange<T extends Tile>(items: readonly T[], rows: Row[], expanded?: string) {
  const slots = new Map(rows)
  const groups = new Map<string, string[]>()
  const byId = new Map<string, T>()
  for (const item of items) if (item.type === 'app') byId.set(item.id, item)
  const ordered: T[] = []
  for (const [id, label] of slots) {
    const tile = byId.get(id)
    if (!tile || label === '#') continue
    ordered.push(tile)
    if (label) groups.set(label, [...(groups.get(label) ?? []), id])
  }
  for (const item of items) if (item.type !== 'app' || !slots.has(item.id)) ordered.push(item)
  return organize(ordered, Object.fromEntries(groups), expanded)
}
export function groupRows(rows: Row[], source: string, target: string): Row[] {
  const slots = new Map(rows)
  if (
    source === target ||
    !slots.has(source) ||
    !slots.has(target) ||
    slots.get(source) === '#' ||
    slots.get(target) === '#'
  )
    return rows
  let name = slots.get(target) ?? ''
  if (!name) {
    const used = new Set(slots.values())
    name = 'Folder'
    for (let n = 2; used.has(name); n++) name = 'Folder ' + n
  }
  return rows.map(([id, label]) => [id, id === source || id === target ? name : label])
}
export function parseDoc(raw: string, user: string) {
  if (new TextEncoder().encode(raw).byteLength > 65536) throw Error('Oversized layout')
  const data = JSON.parse(raw),
    value = JSON.stringify(data?.rows),
    rows = decode(value)
  if (!user || data?.version !== 2 || data.user !== user || JSON.stringify(rows) !== value || rows.length > 512)
    throw Error('Invalid layout')
  return rows
}
export function guard(tag: string | null): { collision: string; headers: Record<string, string> } {
  if (tag === null) return { collision: 'error', headers: {} }
  if (!/^"[a-zA-Z0-9-]+"$/.test(tag)) throw Error('Missing file revision')
  return { collision: 'replace', headers: { 'If-Match': tag } }
}
export type Snapshot = { rows: Row[]; tag: string | null }
export function bindSave(snapshot: Snapshot | undefined, save: (rows: Row[], tag: string | null) => Promise<void>) {
  if (!snapshot) return undefined
  const { tag } = snapshot
  return (rows: Row[]) => save(rows, tag)
}
export function storage(
  user: string,
  home: string,
  authorize: (path: string) => Promise<string>,
  headers: () => Record<string, string>,
) {
  if (!user || !(home === '/Home' || (home === '/Users/' + user && /^[a-zA-Z0-9_-]+$/.test(user))))
    throw Error('Invalid profile')
  const path = encodeURIComponent(home + '/.umbrel-enhanced-layout-v2.json')
  async function read(): Promise<Snapshot> {
    const url = await authorize('/api/files/view?path=' + path)
    const r = await fetch(url, {
      cache: 'no-store',
      redirect: 'error',
      mode: 'same-origin',
      signal: AbortSignal.timeout(12000),
    })
    if (r.status === 404) return { rows: [], tag: null }
    const tag = r.headers.get('etag')
    if (!r.ok || !tag || Number(r.headers.get('content-length')) > 65536) throw Error('Layout unavailable')
    guard(tag)
    return { tag, rows: parseDoc(await r.text(), user) }
  }
  async function save(rows: Row[], tag: string | null) {
    const opts = guard(tag),
      body = JSON.stringify({ version: 2, user, rows })
    parseDoc(body, user)
    const r = await fetch('/api/files/upload?path=' + path + '&collision=' + opts.collision, {
      method: 'POST',
      headers: { ...headers(), ...opts.headers },
      body: new Blob([body], { type: 'application/json' }),
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
    })
    if (r.status === 412 || r.status === 400)
      throw Error('Layout changed. Close and reopen the editor before saving.')
    if (!r.ok) throw Error('Could not save. Check your connection.')
    const result = await read()
    if (!result.tag || JSON.stringify(result.rows) !== JSON.stringify(rows))
      throw Error('Save not confirmed. Reopen to check.')
    return result
  }
  return { read, save }
}
export function dragSession(account?: string) {
  return {account, current: ''}
}
export async function saveWithRefresh<T>(write: () => Promise<T>, refresh: () => Promise<void>): Promise<T> {
  try { return await write() }
  catch (error) {
    await refresh()
    throw error
  }
}
export function pair(rows: Row[], source: string, target: string) {
  if (!source || !target || new Map(rows).get(source) !== '') return rows
  return groupRows(rows, source, target)
}
