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
export function move(rows: Row[], from: number, to: number) {
  const next = rows.slice()
  if (from >= 0 && to >= 0 && from < rows.length && to < rows.length)
    next.splice(to, 0, ...next.splice(from, 1))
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
