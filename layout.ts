type Tile = {type:'app'; id:string} | {type:'machine' | 'shortcut'}
type Folder = {type:'folder'; name:string; ids:string[]}

// Only process tiles already authorized and sorted by the desktop.
export function organize<T extends Tile>(items: readonly T[], groups: Record<string, readonly string[]>, expanded?: string) {
  const result: (T | Folder)[] = []
  const members: T[] = []
  const folders = new Map<string, Folder>()
  for (const item of items) {
    const id = item.type === 'app' ? item.id : undefined
    const name = id && Object.keys(groups).find(key => groups[key].includes(id))
    if (!name || !id) {
      result.push(item)
      continue
    }
    let folder = folders.get(name)
    if (!folder) {
      folder = {type:'folder', name, ids:[]}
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
