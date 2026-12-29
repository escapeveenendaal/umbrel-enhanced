import { useEffect, useLayoutEffect, useRef, useState, useMemo, type ReactNode } from 'react'
import { pair, arrange, storage, saveWithRefresh, decode, move, arrowTarget, bindSave, groupRows, type Row, type Snapshot } from './layout'
type App = { id: string; name: string; icon: string }
type Store = ReturnType<typeof storage>
export function useLayoutPrefs(
  user: string | undefined,
  home: string | undefined,
  authorize: Parameters<typeof storage>[2],
  headers: Parameters<typeof storage>[3],
) {
  const store = useMemo(
    () => (user && home ? storage(user, home, authorize, headers) : undefined),
    [user, home, authorize, headers],
  )
  const key = 'enhanced:v1:' + user
  const [state, set] = useState<{ store: Store; data?: Snapshot; error?: boolean }>()
  const seq = useRef(0)
  const activeStore = useRef<Store | undefined>(undefined)
  useLayoutEffect(() => {
    activeStore.current = store
    return () => {
      activeStore.current = undefined
    }
  }, [store])
  useEffect(() => {
    if (!store) return
    async function refresh() {
      if (!store || document.hidden) return
      const n = ++seq.current
      try {
        const data = await store.read()
        if (n === seq.current)
          set((old) => (old?.store === store && !old.error && old.data?.tag === data.tag ? old : { store, data }))
      } catch {
        if (n === seq.current)
          set((old) => ({ store, error: true, data: old?.store === store ? old.data : undefined }))
      }
    }
    void refresh()
    const timer = setInterval(refresh, 45000)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      seq.current++
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [store])
  const current = state?.store === store ? state : undefined,
    data = current?.data
  const rows = useMemo(() => {
    if (data?.tag) return data.rows
    try {
      return decode(localStorage.getItem(key) ?? '[]')
    } catch {
      return []
    }
  }, [data, key])
  async function save(next: Row[], tag: string | null) {
    if (!store || activeStore.current !== store) throw Error('Sync unavailable. Reopen when connected.')
    seq.current++
    const verified = await saveWithRefresh(() => store.save(next, tag), async () => {
      if (activeStore.current !== store) return
      const n = ++seq.current
      try {
        const fresh = await store.read()
        if (activeStore.current === store && n === seq.current) set({store, data: fresh})
      } catch {
        if (activeStore.current === store && n === seq.current) set({store, error: true})
      }
    })
    if (activeStore.current !== store) return
    seq.current++
    set({ store, data: verified })
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {}
  }
  return {
    rows,
    save: bindSave(data, save),
    status: current?.error
      ? 'Offline · check connection'
      : !data
        ? 'Connecting…'
        : data.tag
          ? 'Synced with Umbrel'
          : 'Save to sync this device’s layout',
  }
}
const css = `
.ue-tile{width:var(--app-w);height:var(--app-h);padding-block:var(--app-pad);display:flex;flex-direction:column;align-items:center;gap:var(--app-gap,10px);color:white;--text-boost:0px}
.ue-tile .ue-glass{width:var(--app-icon);height:var(--app-icon);border-radius:var(--app-icon-radius);overflow:hidden;cursor:pointer;pointer-events:none}
.ue-icons{position:relative;width:100%;height:100%;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(3,minmax(0,1fr));gap:5%;padding:10%}
.ue-icons img,.ue-mini img{width:100%;height:100%;border-radius:24%;object-fit:cover}.ue-tile:active .ue-glass{scale:.95}
.ue-pairs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.ue-pairs button{position:relative;touch-action:none;user-select:none;-webkit-touch-callout:none;-webkit-user-select:none;min-width:0;padding:7px 1px;border-radius:16px;display:grid;justify-items:center;gap:5px}.ue-pairs button>*{pointer-events:none}.ue-pairs span{width:44px;height:44px}.ue-pairs img{border-radius:22%;display:block}.ue-mini{display:grid;grid-template:repeat(3,1fr)/repeat(3,1fr);padding:4px;gap:2px;background:#ffffff25;border-radius:12px}.ue-pairs strong{font:500 12px/16px system-ui;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ue-pairs [aria-pressed=true]{background:#69baff55;outline:2px solid #8ccaff}.ue-pairs [data-over=true],.ue-target{outline:2px solid #53ed96;border-radius:16px;position:relative}.ue-pairs [data-over=true]:after,.ue-target:after{content:'+';position:absolute;right:0;top:0;background:#148747;color:white;border:1px solid white;border-radius:50%;width:21px;font:600 18px/21px system-ui;pointer-events:none;text-align:center}
.ue-panel,.ue-panel *{box-sizing:border-box}.ue-panel{position:fixed;inset:0;margin:auto;width:min(470px,94vw);max-height:85dvh;border:1px solid #fff3;border-radius:32px;padding:clamp(12px,4vw,20px);color:white;background:linear-gradient(140deg,#343945ba,#141822c9);box-shadow:0 30px 90px #0006,inset 0 1px 0 #fff2;backdrop-filter:blur(40px) saturate(155%);font:500 15px/1.35 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;overflow:auto;overscroll-behavior:contain}
.ue-panel::backdrop{background:#070c1e55;backdrop-filter:blur(9px)}.ue-panel[open]{animation:ue-in .26s cubic-bezier(.16,1,.3,1)}@keyframes ue-in{from{opacity:0;transform:scale(.87) translateY(14px)}}
.ue-bar,.ue-line{display:flex;align-items:center;gap:6px}.ue-bar{justify-content:space-between;margin-bottom:14px}.ue-bar strong{font-size:19px;letter-spacing:-.5px}.ue-action,.ue-more{background:#ffffff16;border-radius:22px;padding:9px 13px;color:white;cursor:pointer;min-height:38px}.ue-action:hover,.ue-more:hover{background:#ffffff30}.ue-action:disabled{opacity:.42}.ue-primary{background:white;color:#1b2233;font-weight:650}.ue-primary:hover{background:#d9ebff}.ue-more{position:absolute;top:max(12px,env(safe-area-inset-top));right:16px;z-index:15;line-height:1;letter-spacing:2px;backdrop-filter:blur(16px)}
.ue-panel p{font-size:13px;color:#fffc;margin:10px 0}.ue-list{background:#fff1;border-radius:20px;padding:0 9px;margin:12px 0}.ue-line{padding:9px 0;border-bottom:1px solid #fff2}.ue-line:last-child{border:0}.ue-line img{height:36px;width:36px;border-radius:9px}.ue-line label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ue-line input,.ue-title{background:#0002;border-radius:9px;padding:5px 8px;display:block;width:100%;font-size:16px;color:white;min-width:0}.ue-line input{margin-top:4px}.ue-line button{padding:6px;min-width:32px;font-size:13px}.ue-title{text-align:center;background:transparent;font-size:23px;font-weight:600}.ue-title:focus{background:#0003}.ue-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));justify-items:center;row-gap:16px;padding:14px 0}.ue-grid>div{max-width:100%;display:flex;justify-content:center}.ue-panel [role=alert]{color:#ffcfbf}.ue-line[data-over=true]{background:#71aaff55;border-radius:12px}
@media(prefers-reduced-motion:reduce){.ue-panel[open]{animation:none}.ue-glass{transition:none}}
`
export function FolderTile({ name, icons, open, glass }: { name: string; icons: string[]; open: () => void; glass: (children:ReactNode)=>ReactNode }) {
  return (
    <button className="ue-tile" onClick={open} aria-label={name}>
      {glass(<div className="ue-icons">{icons.slice(0,9).map((src,i)=><img key={i} src={src} alt="" draggable={false}/>)}</div>)}
      <div className="max-w-[var(--app-label-w,100%)] shrink-0 text-[length:var(--app-label)] leading-[var(--app-label-leading,1.5)] [font-weight:var(--app-label-weight,400)] drop-shadow-desktop-label"><div className="truncate">{name}</div></div>
    </button>
  )
}
function TouchGrid({rows, apps, update}: {rows: Row[]; apps: Map<string, App>; update: (r: Row[]) => void}) {
  const [picked, pick] = useState(''), [over, hover] = useState('')
  const drag = useRef<{id: string; pointer: number; x: number; y: number; moved: boolean} | null>(null)
  const tiles = arrange(rows.filter(([id]) => apps.has(id)).map(([id]) => ({type: 'app' as const, id})), rows)
  function select(id: string) {
    if (picked) { update(pair(rows, picked, id)); pick('') }
    else if (new Map(rows).get(id) === '') pick(id)
  }
  function hit(x: number, y: number) {
    return document.elementFromPoint(x,y)?.closest<HTMLElement>('[data-pair]')?.dataset.pair ?? ''
  }
  function cancel() { drag.current = null; hover('') }
  return <>
    <p role="status">{picked ? `${apps.get(picked)?.name}: tap another app or folder.` : 'Drag an app onto another app or folder, or tap both in turn. Save when finished.'}</p>
    <div className="ue-pairs">
      {tiles.map(tile => {
        const folder = tile.type === 'folder'
        const ids = folder ? tile.ids : [tile.id], id = ids[0]
        const name = folder ? tile.name : apps.get(id)?.name
        return <button key={(folder ? 'folder:' : 'app:') + id} type="button" data-pair={id}
          aria-label={name} aria-pressed={picked === id} data-over={over === id}
          onContextMenu={e => e.preventDefault()}
          onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0 || drag.current) return
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = {id, pointer:e.pointerId,x:e.clientX,y:e.clientY,moved:false}
          }}
          onPointerMove={e => {
            const d = drag.current
            if (!d || d.pointer !== e.pointerId) return
            if (Math.hypot(e.clientX-d.x,e.clientY-d.y)>8) d.moved=true
            if (!d.moved || folder) return
            pick(id)
            const to = hit(e.clientX,e.clientY)
            hover(to !== id ? to : '')
          }}
          onPointerUp={e => {
            const d=drag.current
            if (!d || d.pointer !== e.pointerId) return
            const to=hit(e.clientX,e.clientY)
            cancel()
            if (!d.moved && to===id) select(id)
            else { if (d.moved && !folder && to) update(pair(rows,id,to)); pick('') }
          }}
          onLostPointerCapture={e=>{if(drag.current?.pointer===e.pointerId){cancel();pick('')}}}
          onPointerCancel={()=>{cancel();pick('')}}
          onClick={e=>{if(e.detail===0) select(id)}}>
          <span className={folder?'ue-mini':''}>{ids.slice(0,9).map(i=><img key={i} draggable={false} src={apps.get(i)?.icon} alt=""/>)}</span>
          <strong>{name}</strong>
        </button>
      })}
    </div>
  </>
}
export function Organizer({
  apps,
  prefs,
  renderApp,
}: {
  apps: App[]
  prefs: ReturnType<typeof useLayoutPrefs>
  renderApp: (id: string) => ReactNode
}) {
  const [grid, showGrid] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null),
    source = useRef(''),
    [commit, setCommit] = useState<typeof prefs.save>()
  const [draft, setDraft] = useState<Row[]>([]),
    [folder, setFolder] = useState(''),
    [title, rename] = useState(''),
    [error, fail] = useState(''),
    [busy, lock] = useState(false),
    [over, hover] = useState('')
  const byId = new Map(apps.map((a) => [a.id, a])),
    slots = new Map(prefs.rows.filter(([id]) => byId.has(id)))
  for (const a of [...apps].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })))
    if (!slots.has(a.id)) slots.set(a.id, '')
  function open(name = '') {
    setCommit(() => prefs.save)
    setDraft([...slots])
    setFolder(name)
    rename(name)
    fail('')
    dialog.current?.showModal()
  }
  useEffect(() => {
    const edit = () => open(),
      show = (e: Event) => {
        const n = (e as CustomEvent).detail
        if (typeof n === 'string' && n !== '#' && [...slots.values()].includes(n)) open(n)
      }
    window.addEventListener('enhanced-edit', edit)
    window.addEventListener('enhanced-folder', show)
    return () => {
      window.removeEventListener('enhanced-edit', edit)
      window.removeEventListener('enhanced-folder', show)
    }
  })
  async function save(rows: Row[]) {
    if (busy || !commit) return
    lock(true)
    fail('')
    try {
      await commit(rows)
      dialog.current?.close()
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Save failed')
    } finally {
      lock(false)
    }
  }
  function done() {
    const next = title.trim()
    if (folder && (!next || next === '#' || (next !== folder && draft.some((r) => r[1] === next))))
      return fail('Choose a different folder name.')
    if (!folder && draft.some((r) => r[1].trim() === '#' && r[1] !== '#')) return fail('Choose another name.')
    if (folder && folder === next) return dialog.current?.close()
    void save(draft.map(([id, n]) => [id, folder && n === folder ? next : n.trim()]))
  }
  function change(id: string, value: string) {
    setDraft(draft.map((r) => (r[0] === id ? [id, value] : r)))
  }
  function row([id, label]: Row, i: number) {
    const app = byId.get(id)
    if (!app) return null
    return (
      <div
        className="ue-line"
        key={id}
        data-over={over === id}
        draggable={label !== '#'}
        onDragStart={(e) => {
          source.current = id
          e.dataTransfer.setData('application/x-umbrel-tile', id)
        }}
        onDragEnd={() => {
          source.current = ''
          hover('')
        }}
        onDragOver={(e) => {
          if (source.current) {
            e.preventDefault()
            hover(id)
          }
        }}
        onDrop={(e) => {
          e.preventDefault()
          setDraft(groupRows(draft, source.current, id))
          hover('')
        }}
      >
        <img src={app.icon} alt="" draggable={false} />
        <label>
          {app.name}
          {label !== '#' && (
            <input
              aria-label={'Folder for ' + app.name}
              placeholder="No folder"
              maxLength={32}
              value={label}
              onChange={(e) => {
                if (e.target.value !== '#') change(id, e.target.value)
              }}
            />
          )}
        </label>
        {label !== '#' &&
          ([-1, 1] as const).map((d) => {
            const target = arrowTarget(draft, i, d)
            return (
              <button
                key={d}
                className="ue-action"
                aria-label={(d < 0 ? 'Move up ' : 'Move down ') + app.name}
                disabled={target < 0}
                onClick={() => setDraft(move(draft, i, target))}
              >
                {d < 0 ? '↑' : '↓'}
              </button>
            )
          })}
        <button className="ue-action" onClick={() => change(id, label === '#' ? '' : '#')}>
          {label === '#' ? 'Show' : 'Hide'}
        </button>
      </div>
    )
  }
  return (
    <>
      <style>{css}</style>
      <button className="ue-more" aria-label="Edit Home Screen" onClick={() => open()}>
        •••
      </button>
      <dialog
        onClose={() => {
          setFolder('')
          setDraft([])
          showGrid(false)
        }}
        className="ue-panel"
        ref={dialog}
        aria-label={folder || 'Edit Home Screen'}
        onCancel={(e) => {
          if (busy) e.preventDefault()
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget && !busy) {
            const b = e.currentTarget.getBoundingClientRect()
            if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
              e.currentTarget.close()
          }
        }}
      >
        <fieldset disabled={busy} style={{ minWidth: 0 }}>
          <div className="ue-bar">
            <button className="ue-action" onClick={() => dialog.current?.close()}>
              {folder ? 'Close' : 'Cancel'}
            </button>
            {folder ? (
              <input
                className="ue-title"
                aria-label="Folder name"
                readOnly={!commit}
                maxLength={32}
                value={title}
                onChange={(e) => rename(e.target.value)}
              />
            ) : (
              <strong>Home Screen</strong>
            )}
            <button className="ue-action ue-primary" disabled={!commit} onClick={done}>
              {busy ? '…' : folder ? 'Done' : 'Save'}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
          {!commit && (
            <p role="status">
              {prefs.save ? 'Layout loaded. Close and reopen to edit.' : `${prefs.status} · Editing requires initial sync.`}
            </p>
          )}
          {folder ? (
            <div className="ue-grid">
              {draft
                .filter(([id, n]) => n === folder && byId.has(id))
                .map(([id]) => (
                  <div key={id} onClick={() => dialog.current?.close()}>
                    {renderApp(id)}
                  </div>
                ))}
            </div>
          ) : commit ? (
            <>
              <p>{prefs.status}</p>
              <button className="ue-action" onClick={()=>showGrid(!grid)}>{grid?'Edit names & order':'Group apps'}</button>
              {grid ? <TouchGrid rows={draft} apps={byId} update={setDraft}/> : <>
              <p>Drag apps together or enter matching folder names. Clear a name to move an app out.</p>
              <div className="ue-list">{draft.map((r, i) => r[1] !== '#' && row(r, i))}</div>
              <strong>Hidden apps</strong>
              <p>Hidden apps keep running and remain searchable.</p>
              <div className="ue-list">{draft.map((r, i) => r[1] === '#' && row(r, i))}</div>
              <button
                className="ue-action"
                onClick={() => {
                  if (confirm('Reset the Home Screen on all synced devices?')) void save([])
                }}
              >
                Reset layout
              </button>
              </>}
            </>
          ) : null}
        </fieldset>
      </dialog>
    </>
  )
}