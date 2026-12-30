import { useEffect, useState } from 'react'
import { uid, key, ago, type DB } from './store'

type S = { id: string; date: string; ex: string; kg: number; reps: number; rpe?: number; bw?: number }
type W = DB & { sets?: S[]; custom?: Ex[]; templates?: { name: string; list: string[] }[] }
type Ex = { name: string; m: string[]; lift?: boolean }
const RANKS = ['Iron', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond']

export function Timer({ id, title, options }: { id: string; title: string; options: number[] }) {
  const [end, setEnd] = useState(() => +(localStorage.getItem(id) ?? 0))
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(t) }, [])
  const start = (s: number) => { const e = s ? Date.now() + s * 1000 : 0; setEnd(e); localStorage.setItem(id, String(e)) }
  const left = Math.max(0, Math.ceil((end - Date.now()) / 1000))
  return <section className="card space-y-2"><h2 className="font-bold">{title}</h2>
    <p className="text-4xl font-bold text-emerald-300">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</p>
    <div className="flex gap-2">{options.map((s) => <button key={s} onClick={() => start(s)} className="rounded-full bg-white/10 px-3 py-1">{s < 600 ? `${s} s` : `${s / 60} min`}</button>)}<button onClick={() => start(0)} className="px-3 text-gray-400">Stop</button></div>
  </section>
}

const MUSCLES = ['traps', 'delts', 'chest', 'biceps', 'triceps', 'forearms', 'abs', 'obliques', 'lats', 'lower back', 'glutes', 'quads', 'adductors', 'hamstrings', 'calves']
const OLD: Record<string, string[]> = { arms: ['biceps', 'triceps', 'forearms'], back: ['traps', 'lats', 'lower back'], shoulders: ['delts'] }
// Left half of the body; the right half is its mirror image
const BODY = 'M50 22H45L44 29L33 33Q24 35 23 45L20 66L15 90L12 104L17 108L22 95L28 72L31 55L35 78L33 96Q31 120 36 144Q33 165 39 188L36 196H46V170L47 150L50 108Z'
const ARM = { delts: 'M33 35Q25 36 24 49L31 49Q32 41 38 36Z', forearms: 'M21.5 69L27.5 70Q25 82 18 94L15.5 92Q17 77 21.5 69Z' }
const FRONT = { ...ARM, traps: 'M45 27L44 31L37 34H46Z', chest: 'M49.3 36H39Q33 42 33.5 51Q41 58 49.3 52Z', biceps: 'M24.5 50.5Q31 49 31 54Q30 64 27.5 68L22.5 66.5Z', abs: 'M49.3 56L43 57L42.5 88L49.3 97Z', obliques: 'M34 56L41.5 58L41 87L36 80Z', quads: 'M35 97Q42 99 44.5 108L45 137L37.5 141Q32 118 35 97Z', adductors: 'M43 100L49.3 107L47 130L45.5 108Z', calves: 'M37 150Q42 147 45 153L43 178H40Q35 163 37 150Z' }
const BACK = { ...ARM, traps: 'M49.3 24L45 30L35 34.5L42 40L49.3 60Z', triceps: 'M24.5 50.5L32 50Q31 61 27.5 69L22.5 66.5Z', lats: 'M34 42L42 43L49 63L45 79L36 71Z', 'lower back': 'M49.3 64L46 80L41 91L49.3 94Z', glutes: 'M49.3 95Q38 87 35 99Q34 115 49.3 112Z', hamstrings: 'M36 116Q42 119 48 115L45.5 143L38 143Q34 129 36 116Z', calves: 'M37.5 148Q42 152 45.5 148Q49 164 43 176L40 175Q33 162 37.5 148Z' }

export default function Workout({ db, up }: { db: DB; up: (fn: (d: DB) => void) => void }) {
  const w = db as W, sets = w.sets ?? [], templates = w.templates ?? []
  const lib = (w.custom ?? []).map((e) => ({ ...e, m: e.m.flatMap((m) => OLD[m] ?? [m]) }))
  const change = (fn: (d: W) => void) => up((d) => fn(d as W))
  const [pick, setEx] = useState('')
  const [tpl, setTpl] = useState('')
  const [f, setF] = useState({ kg: '', reps: '', rpe: '' })
  const [bwChoice, setBwChoice] = useState<Record<string, boolean>>({})
  const info: Ex = lib.find((e) => e.name === pick) ?? lib[0] ?? { name: '', m: [] }
  const ex = info.name
  const bw = Object.entries(db.days).sort().reverse().find(([, v]) => v.kg)?.[1].kg ?? 75
  const useBw = bwChoice[ex] ?? !info.lift
  const dayBw = db.days[key()]?.kg ?? bw
  const mine = sets.filter((s) => s.ex === ex), last = mine[mine.length - 1]
  const score = (s: S) => info.lift ? ((s.kg + (s.bw ?? 0)) * (1 + s.reps / 30)) / bw : s.reps * (1 + s.kg / bw)
  const steps = info.lift ? [0, 0.5, 0.75, 1, 1.5, 2] : [0, 5, 10, 15, 20, 30]
  const best = Math.max(0, ...mine.map(score))
  const rank = steps.filter((n) => best >= n).length - 1
  const today = sets.filter((s) => s.date === key())
  const dates = new Set(sets.map((s) => s.date))
  let streak = 0
  for (let i = dates.has(key()) ? 0 : 1; dates.has(ago(i)); i++) streak++
  const heat = (m: string) => Math.max(0.08, ...[1, 0.65, 0.4, 0.2].map((o, i) => sets.some((s) => s.date === ago(i) && lib.find((e) => e.name === s.ex)?.m.includes(m)) ? o : 0))
  const add = (kg: number, reps: number, rpe?: number, body = useBw ? dayBw : undefined) => change((d) => { (d.sets ??= []).push({ id: uid(), date: key(), ex, kg, reps, rpe, bw: body }) })
  return <>
    <h1 className="text-3xl font-bold">Workout</h1>
    <section className="card">
      <div className="flex justify-center gap-4">{[FRONT, BACK].map((view, i) => <figure key={i} className="flex-1 max-w-44 text-center text-xs text-gray-400">
        <svg viewBox="0 0 100 200" className="w-full">
          <ellipse cx="50" cy="13" rx="8" ry="10" fill="#1c2a24" stroke="#ffffff40" strokeWidth=".6" />
          {['', 'matrix(-1 0 0 1 100 0)'].map((t) => <g key={t} transform={t}>
            <path d={BODY} fill="#1c2a24" stroke="#ffffff30" strokeWidth=".6" />
            {Object.entries(view).map(([m, d]) => <path key={m} d={d} fill="#2EE6A6" fillOpacity={heat(m)} stroke="#a7f3d055" strokeWidth=".5"><title>{m}</title></path>)}
            {!i && <path d="M43 65H49.3M43 73H49.3M43 81H49.3M37 38L48 41M40 106L41 135" fill="none" stroke="#07110d" strokeWidth=".8" />}
          </g>)}
        </svg>{i ? 'Back' : 'Front'}</figure>)}</div>
      <p className="text-sm text-emerald-300 capitalize">{MUSCLES.filter((m) => heat(m) > 0.1).join(', ')}</p>
    </section>
    <p className="text-gray-400">{streak} day streak · today {today.length} sets, {Math.round(today.reduce((a, s) => a + (s.kg + (s.bw ?? 0)) * (s.ex.includes('seconds') ? 0 : s.reps), 0))} kg volume</p>
    <section className="card space-y-3">
      <div className="flex flex-wrap gap-2">{templates.map((t) => <button key={t.name} onClick={() => { setTpl(t.name); setEx(t.list[0]) }} className={`rounded-full px-3 py-1 ${tpl === t.name ? 'bg-emerald-400 text-black' : 'bg-white/10'}`}>{t.name}</button>)}</div>
      <div className="flex flex-wrap gap-2">{templates.find((t) => t.name === tpl)?.list.map((n) => <button key={n} onClick={() => setEx(n)} className={`text-sm border rounded-full px-3 py-1 ${n === ex ? 'border-emerald-400' : 'border-white/15'}`}>{n}</button>)}</div>
      <select aria-label="Exercise" value={ex} onChange={(e) => setEx(e.target.value)}>{lib.map((e) => <option key={e.name}>{e.name}</option>)}</select>
      {ex ? <p className="text-sm text-gray-400 capitalize">Works: {info.m.join(', ')} <button className="ml-2 text-red-300" onClick={() => confirm(`Delete ${ex}?`) && change((d) => { d.custom = d.custom!.filter((z) => z.name !== ex) })}>Delete</button></p> : <p>Add your first exercise below.</p>}
      <p><b>{RANKS[rank]}</b> {rank < 5 && `· next: ${RANKS[rank + 1]}`}</p>
      <div className="h-1 rounded bg-white/10"><div className="h-1 rounded bg-emerald-400" style={{ width: `${rank < 5 ? ((best - steps[rank]) / (steps[rank + 1] - steps[rank])) * 100 : 100}%` }} /></div>
      <form className="grid grid-cols-3 gap-2" onSubmit={(e) => { e.preventDefault(); add(+f.kg, +f.reps, +f.rpe || undefined) }}>
        <input type="number" min="0" step="0.5" placeholder={info.lift ? 'kg' : '+ kg'} value={f.kg} onChange={(e) => setF({ ...f, kg: e.target.value })} />
        <input type="number" min="1" required placeholder={ex.includes('seconds') ? 'sec' : 'reps'} value={f.reps} onChange={(e) => setF({ ...f, reps: e.target.value })} />
        <input type="number" min="1" max="10" step="0.5" placeholder="RPE" value={f.rpe} onChange={(e) => setF({ ...f, rpe: e.target.value })} />
        <label className="col-span-3 flex items-center gap-2 text-sm"><input type="checkbox" className="!w-auto" checked={useBw} onChange={(e) => setBwChoice({ ...bwChoice, [ex]: e.target.checked })} />Use my body weight ({dayBw} kg{db.days[key()]?.kg ? ', today' : ', last logged or default'})</label>
        <button disabled={!ex} className="pill col-span-3 disabled:opacity-40">Log set</button>
      </form>
      {last && <button className="text-emerald-300" onClick={() => add(last.kg, last.reps, last.rpe, last.bw ? dayBw : undefined)}>Copy previous set ({last.kg} kg × {last.reps})</button>}
      {today.map((s) => <div key={s.id} className="flex justify-between text-sm"><span>{s.ex}: {s.bw ? `${s.bw} + ` : ''}{s.kg} kg × {s.reps}{best > 0 && s.ex === ex && score(s) === best && ' 🏅 PR'}</span><button className="px-2 text-gray-500" aria-label="Delete set" onClick={() => change((d) => { d.sets = d.sets!.filter((z) => z.id !== s.id) })}>✕</button></div>)}
    </section>
    <Timer id="aurora-rest" title="Rest timer" options={[60, 90, 180]} />
    <section className="card space-y-2">
      <button className="pill" onClick={() => { const name = today.length && prompt('Template name'); if (name && !templates.some((t) => t.name === name)) change((d) => { (d.templates ??= []).push({ name, list: [...new Set(today.map((s) => s.ex))] }) }) }}>Save today as template</button>
      {w.templates?.map((t) => <button key={t.name} className="block text-red-300 text-sm" onClick={() => change((d) => { d.templates = d.templates!.filter((z) => z.name !== t.name) })}>Delete template “{t.name}”</button>)}
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget), name = String(v.get('n')).trim(); if (name && !lib.some((l) => l.name === name)) change((d) => { (d.custom ??= []).push({ name, m: v.getAll('m').map(String), lift: v.get('t') === 'lift' }) }); e.currentTarget.reset() }}>
        <input name="n" required placeholder="New exercise" />
        <fieldset className="w-full flex flex-wrap gap-2 text-sm capitalize">{MUSCLES.map((m) => <label key={m} className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1"><input type="checkbox" name="m" value={m} className="!w-auto" />{m}</label>)}</fieldset>
        <select name="t" aria-label="Type"><option value="body">Bodyweight</option><option value="lift">Weights</option></select>
        <button className="pill">Add</button>
      </form>
    </section>
  </>
}
