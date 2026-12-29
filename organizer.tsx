import { useRef, useState } from 'react'
import { decode, move, type Row } from './layout'

export function useLayoutPrefs(user?: string) {
  const key = 'enhanced:v1:' + user
  const [saved, setSaved] = useState<{ key: string; rows: Row[] }>()
  let rows: Row[] = []
  try {
    rows = saved?.key === key ? saved.rows : decode(localStorage.getItem(key) ?? '[]')
  } catch {
    /* unavailable storage: show stock tiles */
  }
  function save(next: Row[]) {
    if (!user) throw Error('Missing profile')
    if (next.length) localStorage.setItem(key, JSON.stringify(next))
    else localStorage.removeItem(key)
    setSaved({ key, rows: next })
  }
  return { rows, save }
}

type Props = { apps: { id: string; name: string }[]; rows: Row[]; save: (next: Row[]) => void }
export function Organizer({ apps, rows, save }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const drag = useRef(-1)
  const [draft, setDraft] = useState<Row[]>([])
  const [error, setError] = useState(false)
  const names = new Map(apps.map((a) => [a.id, a.name]))
  function open() {
    const known = new Map(rows)
    const next = rows.filter(([id]) => names.has(id))
    for (const a of apps) if (!known.has(a.id)) next.push([a.id, ''])
    setDraft(next)
    setError(false)
    dialog.current?.showModal()
  }
  function commit(next: Row[]) {
    try {
      save(next)
      dialog.current?.close()
    } catch {
      setError(true)
    }
  }
  return (
    <>
      <button
        type="button"
        className="flex h-[var(--app-h)] w-[var(--app-w)] flex-col items-center justify-center gap-2 text-white"
        onClick={open}
      >
        <span className="grid size-12 place-items-center rounded-2xl bg-white/20 text-2xl" aria-hidden>
          ☷
        </span>
        <span className="text-xs">Organize</span>
      </button>
      <dialog
        ref={dialog}
        aria-label="Organize apps"
        style={{
          margin: 'auto',
          color: '#fff',
          background: '#182032',
          borderRadius: 22,
          width: 'min(94vw,560px)',
          maxHeight: '82dvh',
          padding: 18,
          textAlign: 'left',
          colorScheme: 'dark',
        }}
        onKeyDown={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.stopPropagation()}
      >
        <h2 style={{ fontWeight: 600, fontSize: 20 }}>Organize apps</h2>
        <p style={{ fontSize: 14, margin: '8px 0 16px' }}>
          Use the same folder name to group apps. Clear it to ungroup. Drag rows or use the arrows. Saved in
          this browser.
        </p>
        <div style={{ maxHeight: '42dvh', overflowY: 'auto', overscrollBehavior: 'contain' }}>
          {draft.map(([id, label], i) => {
            const name = names.get(id)
            function change(value: string) {
              setDraft(draft.map((row, j) => (i === j ? [id, value] : row)))
            }
            return (
              <div
                key={id}
                draggable
                onDragStart={(e) => {
                  drag.current = i
                  e.dataTransfer.setData('text/plain', String(i))
                }}
                onDragEnd={() => {
                  drag.current = -1
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  setDraft(move(draft, drag.current, i))
                  drag.current = -1
                }}
                style={{ padding: '8px 0', borderTop: '1px solid #ffffff30' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <strong style={{ flex: 1, overflowWrap: 'anywhere' }}>{name}</strong>
                  <button
                    type="button"
                    aria-label={'Move up ' + name}
                    style={{ width: 42, height: 42 }}
                    disabled={!i}
                    onClick={() => setDraft(move(draft, i, i - 1))}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={'Move down ' + name}
                    style={{ width: 42, height: 42 }}
                    disabled={i === draft.length - 1}
                    onClick={() => setDraft(move(draft, i, i + 1))}
                  >
                    ↓
                  </button>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <input
                    aria-label={'Folder for ' + name}
                    placeholder="No folder"
                    maxLength={32}
                    disabled={label === '#'}
                    value={label === '#' ? '' : label}
                    onChange={(e) => change(e.target.value.replaceAll('#', ''))}
                    style={{
                      background: '#ffffff14',
                      borderRadius: 8,
                      minWidth: 0,
                      padding: 8,
                      flex: 1,
                      fontSize: 16,
                    }}
                  />
                  <label>
                    <input
                      type="checkbox"
                      checked={label === '#'}
                      onChange={(e) => change(e.target.checked ? '#' : '')}
                    />{' '}
                    Hide
                  </label>
                </div>
              </div>
            )
          })}
        </div>
        {error && <p role="alert">Could not save. Check browser storage.</p>}
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginTop: 16 }}>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Reset app order, folders and hidden apps?')) commit([])
            }}
          >
            Reset
          </button>
          <button type="button" style={{ marginLeft: 'auto' }} onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button
            type="button"
            style={{ background: '#395fce', borderRadius: 12, padding: '10px 18px' }}
            onClick={() => commit(draft.map(([id, l]) => [id, l.trim()]))}
          >
            Save
          </button>
        </div>
      </dialog>
    </>
  )
}
