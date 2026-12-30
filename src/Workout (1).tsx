import { useEffect, useState } from 'react'
import { uid, key, ago, type DB } from './store'

type S = { id: string; date: string; ex: string; kg: number; reps: number; rpe?: number; bw?: number }
type W = DB & { sets?: S[]; custom?: Ex[]; templates?: { name: string; list: string[] }[] }
type Ex = { name: string; m: string[]; lift?: boolean }
const x = (name: string, m: string, lift?: boolean): Ex => ({ name, m: m.split(' '), lift })
const LIB = [
  x('Pull-up', 'back arms'), x('Chin-up', 'back arms'), x('Dip', 'chest arms shoulders'), x('Push-up', 'chest arms shoulders'), x('Diamond push-up', 'arms chest'), x('Pike push-up', 'shoulders arms'), x('Muscle-up', 'back chest arms'), x('L-sit (seconds)', 'abs'), x('Hang (seconds)', 'arms back'), x('Leg raise', 'abs'), x('Bodyweight squat', 'quads glutes'), x('Pistol squat', 'quads glutes'),
  x('Back squat', 'quads glutes', true), x('Romanian deadlift', 'hamstrings glutes back', true), x('Bulgarian split squat', 'quads glutes', true), x('Leg press', 'quads glutes', true), x('Leg curl', 'hamstrings', true), x('Leg extension', 'quads', true), x('Walking lunge', 'quads glutes', true), x('Standing calf raise', 'calves', true), x('Seated calf raise', 'calves', true),
]
const BUILT = [
  { name: 'Push', list: ['Dip', 'Push-up', 'Pike push-up', 'Diamond push-up'] },
  { name: 'Pull', list: ['Pull-up', 'Chin-up', 'Hang (seconds)', 'Leg raise'] },
  { name: 'Legs', list: ['Back squat', 'Romanian deadlift', 'Bulgarian split squat', 'Leg curl', 'Standing calf raise'] },
  { name: 'Skills', list: ['Muscle-up', 'L-sit (seconds)', 'Pistol squat'] },
]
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

const SHAPES: Record<string, string[]> = {
  shoulders: ['M22 30h10v10H22z', 'M58 30h10v10H58z'], arms: ['M18 42h9v30h-9z', 'M63 42h9v30h-9z'],
  quads: ['M31 82h12v36H31z', 'M47 82h12v36H47z'], calves: ['M32 122h10v32H32z', 'M48 122h10v32H48z'],
}
const FRONT = { ...SHAPES, chest: ['M33 31h24v17H33z'], abs: ['M36 50h18v24H36z'] }
const BACK = { shoulders: SHAPES.shoulders, arms: SHAPES.arms, back: ['M33 31h24v40H33z'], glutes: ['M32 74h26v16H32z'], hamstrings: ['M31 92h12v28H31z', 'M47 92h12v28H47z'], calves: SHAPES.calves }

export default function Workout({ db, up }: { db: DB; up: (fn: (d: DB) => void) => void }) {
  const w = db as W, sets = w.sets ?? [], lib = [...LIB, ...(w.custom ?? [])], templates = [...BUILT, ...(w.templates ?? [])]
  const change = (fn: (d: W) => void) => up((d) => fn(d as W))
  const [ex, setEx] = useState('Pull-up')
  const [tpl, setTpl] = useState('')
  const [f, setF] = useState({ kg: '', reps: '', rpe: '' })
  const [bwChoice, setBwChoice] = useState<Record<string, boolean>>({})
  const info = lib.find((e) => e.name === ex) ?? lib[0]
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
    <section className="card flex justify-center gap-8">{[FRONT, BACK].map((view, i) => <figure key={i} className="text-center text-xs text-gray-400">
      <svg viewBox="0 0 90 160" className="h-48"><circle cx="45" cy="16" r="10" fill="#ffffff20" />
        {Object.entries(view).map(([m, paths]) => paths.map((p) => <path key={m + p} d={p} fill="#2EE6A6" fillOpacity={heat(m)} />))}</svg>{i ? 'Back' : 'Front'}</figure>)}</section>
    <p className="text-gray-400">{streak} day streak · today {today.length} sets, {Math.round(today.reduce((a, s) => a + (s.kg + (s.bw ?? 0)) * (s.ex.includes('seconds') ? 0 : s.reps), 0))} kg volume</p>
    <section className="card space-y-3">
      <div className="flex flex-wrap gap-2">{templates.map((t) => <button key={t.name} onClick={() => { setTpl(t.name); setEx(t.list[0]) }} className={`rounded-full px-3 py-1 ${tpl === t.name ? 'bg-emerald-400 text-black' : 'bg-white/10'}`}>{t.name}</button>)}</div>
      <div className="flex flex-wrap gap-2">{templates.find((t) => t.name === tpl)?.list.map((n) => <button key={n} onClick={() => setEx(n)} className={`text-sm border rounded-full px-3 py-1 ${n === ex ? 'border-emerald-400' : 'border-white/15'}`}>{n}</button>)}</div>
      <select aria-label="Exercise" value={ex} onChange={(e) => setEx(e.target.value)}>{lib.map((e) => <option key={e.name}>{e.name}</option>)}</select>
      <p><b>{RANKS[rank]}</b> {rank < 5 && `· next: ${RANKS[rank + 1]}`}</p>
      <div className="h-1 rounded bg-white/10"><div className="h-1 rounded bg-emerald-400" style={{ width: `${rank < 5 ? ((best - steps[rank]) / (steps[rank + 1] - steps[rank])) * 100 : 100}%` }} /></div>
      <form className="grid grid-cols-3 gap-2" onSubmit={(e) => { e.preventDefault(); add(+f.kg, +f.reps, +f.rpe || undefined) }}>
        <input type="number" min="0" step="0.5" placeholder={info.lift ? 'kg' : '+ kg'} value={f.kg} onChange={(e) => setF({ ...f, kg: e.target.value })} />
        <input type="number" min="1" required placeholder={ex.includes('seconds') ? 'sec' : 'reps'} value={f.reps} onChange={(e) => setF({ ...f, reps: e.target.value })} />
        <input type="number" min="1" max="10" step="0.5" placeholder="RPE" value={f.rpe} onChange={(e) => setF({ ...f, rpe: e.target.value })} />
        <label className="col-span-3 flex items-center gap-2 text-sm"><input type="checkbox" className="!w-auto" checked={useBw} onChange={(e) => setBwChoice({ ...bwChoice, [ex]: e.target.checked })} />Use my body weight ({dayBw} kg{db.days[key()]?.kg ? ', today' : ', last logged or default'})</label>
        <button className="pill col-span-3">Log set</button>
      </form>
      {last && <button className="text-emerald-300" onClick={() => add(last.kg, last.reps, last.rpe, last.bw ? dayBw : undefined)}>Copy previous set ({last.kg} kg × {last.reps})</button>}
      {today.map((s) => <div key={s.id} className="flex justify-between text-sm"><span>{s.ex}: {s.bw ? `${s.bw} + ` : ''}{s.kg} kg × {s.reps}{best > 0 && s.ex === ex && score(s) === best && ' 🏅 PR'}</span><button className="px-2 text-gray-500" aria-label="Delete set" onClick={() => change((d) => { d.sets = d.sets!.filter((z) => z.id !== s.id) })}>✕</button></div>)}
    </section>
    <Timer id="aurora-rest" title="Rest timer" options={[60, 90, 180]} />
    <section className="card space-y-2">
      <button className="pill" onClick={() => { const name = today.length && prompt('Template name'); if (name && !templates.some((t) => t.name === name)) change((d) => { (d.templates ??= []).push({ name, list: [...new Set(today.map((s) => s.ex))] }) }) }}>Save today as template</button>
      {w.templates?.map((t) => <button key={t.name} className="block text-red-300 text-sm" onClick={() => change((d) => { d.templates = d.templates!.filter((z) => z.name !== t.name) })}>Delete template “{t.name}”</button>)}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget), name = String(v.get('n')).trim(); if (name && !lib.some((l) => l.name === name)) change((d) => { (d.custom ??= []).push({ name, m: [String(v.get('m'))], lift: v.get('t') === 'lift' }) }); e.currentTarget.reset() }}>
        <input name="n" required placeholder="New exercise" />
        <select name="m" aria-label="Muscle">{['chest', 'back', 'shoulders', 'arms', 'abs', 'quads', 'hamstrings', 'glutes', 'calves'].map((m) => <option key={m}>{m}</option>)}</select>
        <select name="t" aria-label="Type"><option value="body">Bodyweight</option><option value="lift">Weights</option></select>
        <button className="pill">Add</button>
      </form>
    </section>
  </>
}
