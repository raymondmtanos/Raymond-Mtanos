import { useState, type FormEvent, type ReactNode } from 'react'
import { Check, Dumbbell, Sun, Target, Repeat, Footprints, Scale, Settings, X, ArrowUp } from 'lucide-react'
import { ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ReferenceLine } from 'recharts'
import { useDB, uid, key, ago, empty, count, streaks, parseBackup, type Scope } from './store'

import Workout, { Timer } from './Workout'

type P = ReturnType<typeof useDB>
const tabs = [['Today', Sun], ['Workout', Dumbbell], ['Goals', Target], ['Habits', Repeat], ['Runs', Footprints], ['Body', Scale], ['Settings', Settings]] as const

const Card = ({ title, children }: { title?: string; children: ReactNode }) => (
  <section className="card space-y-3">{title && <h2 className="font-bold">{title}</h2>}{children}</section>
)
const Tick = ({ on, label, click }: { on: boolean; label: string; click: () => void }) => (
  <button onClick={click} aria-pressed={on} className="flex items-center gap-3 text-left flex-1">
    <span className={`size-7 shrink-0 rounded-full border grid place-items-center transition ${on ? 'bg-emerald-400 border-emerald-300 shadow-[0_0_14px_#2ee6a6]' : 'border-emerald-400/60'}`}>{on && <Check size={16} color="#07110d" />}</span>
    <span className={on ? 'line-through text-gray-500' : ''}>{label}</span>
  </button>
)
const Del = ({ click }: { click: () => void }) => <button aria-label="Delete" onClick={() => confirm('Delete this?') && click()} className="p-2 text-gray-500"><X size={16} /></button>
// Form that hands back named values, then resets
const Add = ({ children, save, label = 'Add' }: { children: ReactNode; save: (v: Record<string, string>) => void; label?: string }) => (
  <form className="flex flex-wrap gap-2 *:flex-1 *:basis-28" onSubmit={(e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    save(Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>)
    e.currentTarget.reset()
  }}>{children}<button className="pill">{label}</button></form>
)

function parseTask(text: string) {
  const m = text.match(/\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i)
  let time = ''
  if (m) {
    let h = +m[1]
    const half = m[3]?.toLowerCase()
    if (half) h = (h % 12) + (half === 'pm' ? 12 : 0)
    if (h < 24 && +(m[2] ?? 0) < 60) time = `${String(h).padStart(2, '0')}:${m[2] ?? '00'}`
  }
  return { title: (time ? text.replace(m![0], '') : text).trim(), time }
}

const reminder = (name: string, time: string, scope: Scope) => {
  const at = `${key().replaceAll('-', '')}T${time.replace(':', '')}00`
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(name)}&dates=${at}/${at}&recur=RRULE:FREQ=${scope.toUpperCase()}`
}

function Today({ db, up }: P) {
  const t = key(), tasks = db.tasks.filter((x) => x.date === t), day = db.days[t] ?? {}, water = day.water ?? 0
  const hour = new Date().getHours()
  const drink = (ml: number) => up((d) => { d.days[t] = { ...d.days[t], water: Math.max(0, water + ml) } })
  return <>
    <header><p className="text-gray-400">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      <h1 className="text-3xl font-bold">Good {hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, {db.name}</h1></header>
    <Add save={(v) => { const p = parseTask(v.text); if (p.title) up((d) => { d.tasks.push({ id: uid(), date: t, done: false, ...p }) }) }}>
      <input name="text" placeholder="Type your day: Leg day at 7am" required />
    </Add>
    <div className="grid gap-4 md:grid-cols-2">
      <Card title={`Checklist · ${tasks.filter((x) => x.done).length} of ${tasks.length} done`}>
        {tasks.map((x) => <div key={x.id} className="flex items-center">
          <Tick on={x.done} label={`${x.time} ${x.title}`} click={() => up((d) => { const y = d.tasks.find((z) => z.id === x.id)!; y.done = !y.done })} />
          <Del click={() => up((d) => { d.tasks = d.tasks.filter((z) => z.id !== x.id) })} /></div>)}
      </Card>
      <Card title="Hydration">
        <div className="flex gap-4 items-center">
          <div className="h-28 w-16 border border-white/30 rounded-b-2xl flex items-end overflow-hidden"><div className="w-full bg-sky-500/70 transition-all duration-500" style={{ height: `${Math.min(100, water / 25)}%` }} /></div>
          <div className="space-y-2"><p className="text-2xl font-bold">{(water / 1000).toFixed(2)} / 2.5 L</p>
            {[250, 500, -250].map((n) => <button key={n} onClick={() => drink(n)} className="border border-white/20 rounded-full px-3 py-1 mr-2">{n > 0 && '+'}{n} ml</button>)}</div>
        </div>
      </Card>
      <Card title="Daily habits">
        {db.habits.filter((h) => h.scope === 'daily').map((h) => <div key={h.id} className="flex items-center gap-2">
          <Tick on={count(db, h.id, t) >= h.target} label={`${h.time ?? ''} ${h.name} (${count(db, h.id, t)}/${h.target})`} click={() => up((d) => { const l = (d.log[h.id] ??= {}); l[t] = (l[t] ?? 0) >= h.target ? 0 : (l[t] ?? 0) + 1 })} />
          <span className="text-emerald-300 text-sm">{streaks(db, h).current} day streak</span></div>)}
      </Card>
      <Timer id="aurora-focus" title="Focus timer" options={[1500, 3000, 5400]} />
      <Card title="Weight and sleep">
        <p className="text-2xl font-bold">{day.kg?.toFixed(1) ?? '–'} kg · {day.sleepMin ? `${Math.floor(day.sleepMin / 60)} h ${day.sleepMin % 60} min` : '– sleep'}</p>
        <p className="text-gray-400 text-sm">Edit these in the Body tab.</p>
      </Card>
    </div>
  </>
}

function Goals({ db, up }: P) {
  return <>
    <h1 className="text-3xl font-bold">What you want from 2027</h1>
    <Add label="Add goal" save={(v) => up((d) => { d.goals.push({ id: uid(), title: v.title, why: '', month: '2027-12', steps: [], target: 0, habitId: '' }) })}>
      <input name="title" placeholder="Add a goal, like: run 500 km" required />
    </Add>
    {db.goals.map((g, i) => {
      const done = g.habitId ? count(db, g.habitId, '2027') : g.steps.filter((s) => s.done).length
      const total = g.habitId ? g.target : g.steps.length
      const edit = (fn: (x: typeof g) => void) => up((d) => fn(d.goals[i]))
      return <details key={g.id} className="card">
        <summary className="cursor-pointer"><b>{g.title}</b>
          <p className="text-sm text-gray-400">{done} of {total} {g.habitId ? 'logged' : 'steps'} · by {g.month}</p>
          <div className="h-1 rounded bg-white/10 mt-2"><div className="h-1 rounded bg-emerald-400" style={{ width: `${total ? Math.min(100, (done / total) * 100) : 0}%` }} /></div></summary>
        <div className="space-y-3 mt-4">
          <input aria-label="Title" value={g.title} onChange={(e) => edit((x) => { x.title = e.target.value })} />
          <input value={g.why} placeholder="Why this matters to you" onChange={(e) => edit((x) => { x.why = e.target.value })} />
          {g.steps.map((s, j) => <div key={s.id} className="flex"><Tick on={s.done} label={s.text} click={() => edit((x) => { x.steps[j].done = !s.done })} /><Del click={() => edit((x) => { x.steps.splice(j, 1) })} /></div>)}
          <Add save={(v) => edit((x) => { x.steps.push({ id: uid(), text: v.step, done: false }) })}><input name="step" placeholder="Add a step" required /></Add>
          <label className="block">Count a habit (2027 entries)<select value={g.habitId} onChange={(e) => edit((x) => { x.habitId = e.target.value })}><option value="">None, use steps</option>{db.habits.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></label>
          <label className="block">Number to reach<input type="number" min="0" value={g.target} onChange={(e) => edit((x) => { x.target = +e.target.value })} /></label>
          <label className="block">Aim for<input type="month" value={g.month} onChange={(e) => edit((x) => { x.month = e.target.value })} /></label>
          <button className="text-red-300" onClick={() => confirm('Delete goal?') && up((d) => { d.goals.splice(i, 1) })}>Delete goal</button>
        </div>
      </details>
    })}
  </>
}

function Habits({ db, up }: P) {
  const [scope, setScope] = useState<Scope>('daily')
  const month = key().slice(0, 7), days = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate()
  return <>
    <h1 className="text-3xl font-bold">Habits</h1>
    <div className="flex gap-2">{(['daily', 'monthly', 'yearly'] as const).map((s) => <button key={s} onClick={() => setScope(s)} className={`rounded-full px-4 py-1 capitalize ${s === scope ? 'bg-emerald-400 text-black' : 'bg-white/10'}`}>{s}</button>)}</div>
    <Add save={(v) => up((d) => { const p = parseTask(v.name); d.habits.push({ id: uid(), name: p.title || v.name, time: p.time, scope, target: Math.max(1, +v.target || 1) }) })}>
      <input name="name" placeholder={scope === 'daily' ? 'Wake up at 8' : `New ${scope} habit`} required /><input name="target" type="number" min="1" placeholder="Times per period" />
    </Add>
    {db.habits.filter((h) => h.scope === scope).map((h) => {
      const s = streaks(db, h)
      return <Card key={h.id}>
        <div className="flex items-center gap-2"><input aria-label="Habit name" value={h.name} onChange={(e) => up((d) => { d.habits.find((x) => x.id === h.id)!.name = e.target.value })} />
          <button aria-label="Move up" className="p-2" onClick={() => up((d) => { const i = d.habits.findIndex((x) => x.id === h.id); let j = i - 1; while (j >= 0 && d.habits[j].scope !== scope) j--; if (j >= 0) [d.habits[i], d.habits[j]] = [d.habits[j], d.habits[i]] })}><ArrowUp size={16} /></button>
          <Del click={() => up((d) => { d.habits = d.habits.filter((x) => x.id !== h.id); delete d.log[h.id]; d.goals.forEach((g) => { if (g.habitId === h.id) g.habitId = '' }) })} /></div>
        <div className="flex gap-2 items-center"><input type="time" aria-label="Habit time" value={h.time ?? ''} onChange={(e) => up((d) => { d.habits.find((x) => x.id === h.id)!.time = e.target.value })} />
          {h.time && <a className="pill text-sm" target="_blank" rel="noreferrer" href={reminder(h.name, h.time, h.scope)}>Remind me</a>}</div>
        <p className="text-sm text-gray-400">{s.now}/{h.target} this period · streak {s.current} · best {s.best}</p>
        <div className="flex gap-2">
          <button className="pill" onClick={() => up((d) => { const l = (d.log[h.id] ??= {}); l[key()] = (l[key()] ?? 0) + 1 })}>Log one</button>
          <button className="px-3 text-gray-400" onClick={() => up((d) => { const l = d.log[h.id]; if (l?.[key()]) l[key()]-- })}>Undo</button></div>
        <div className="grid grid-cols-10 gap-1 max-w-64">{Array.from({ length: days }, (_, i) => { const d = `${month}-${String(i + 1).padStart(2, '0')}`; return <span key={d} title={d} className={`aspect-square rounded ${db.log[h.id]?.[d] ? 'bg-emerald-400' : 'bg-white/10'}`} /> })}</div>
      </Card>
    })}
  </>
}

const Range = ({ value, set }: { value: number; set: (n: number) => void }) => <div className="flex gap-2">{[7, 30, 90, 9999].map((n) => <button key={n} onClick={() => set(n)} className={`rounded-full px-3 py-1 text-sm ${n === value ? 'bg-emerald-400 text-black' : 'bg-white/10'}`}>{n > 90 ? 'All' : `${n}D`}</button>)}</div>
const Graph = ({ data, k, unit, bar }: { data: object[]; k: string; unit: string; bar?: boolean }) => {
  const axes = <><XAxis dataKey="d" stroke="#6b7280" fontSize={11} /><YAxis stroke="#6b7280" fontSize={11} width={34} domain={bar ? [0, 'auto'] : ['dataMin - 1', 'dataMax + 1']} unit="" /><Tooltip contentStyle={{ background: '#101a16', border: 0 }} formatter={(v) => `${v} ${unit}`} /></>
  return <div className="h-48"><ResponsiveContainer>{bar
    ? <BarChart data={data}>{axes}<Bar dataKey={k} fill="#34D399" radius={6} />{k === 'h' && <ReferenceLine y={8} stroke="#fff" strokeDasharray="4 4" />}</BarChart>
    : <LineChart data={data}>{axes}<Line dataKey={k} stroke="#2EE6A6" strokeWidth={3} /></LineChart>}</ResponsiveContainer></div>
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`
function Runs({ db, up }: P) {
  const [range, setRange] = useState(30)
  const runs = db.runs.filter((r) => r.date >= ago(range - 1)).sort((a, b) => a.date.localeCompare(b.date))
  const km = runs.reduce((a, r) => a + r.km, 0), sec = runs.reduce((a, r) => a + r.sec, 0)
  const data = runs.map((r) => ({ d: r.date.slice(5), km: r.km, min: Math.round(r.sec / 60) }))
  return <>
    <h1 className="text-3xl font-bold">Runs</h1>
    <Card title="Log a run"><Add save={(v) => {
      const parts = v.time.split(':').map(Number)
      const s = parts.reduce((a, n) => a * 60 + n, 0)
      if (parts.length < 2 || parts.length > 3 || !(s > 0)) return alert('Enter time as mm:ss or hh:mm:ss')
      up((d) => { d.runs.push({ id: uid(), date: v.date, km: +v.km, sec: s, hr: +v.hr || undefined }) })
    }}>
      <input name="date" type="date" defaultValue={key()} required /><input name="km" type="number" step="0.01" min="0.01" placeholder="Distance km" required />
      <input name="time" placeholder="Time mm:ss" required /><input name="hr" type="number" placeholder="Avg heart rate" />
    </Add></Card>
    <Range value={range} set={setRange} />
    <Card><p><b>{km.toFixed(1)} km</b> · {clock(sec)} total (min:s)<br />Pace {km ? clock(sec / km) : '–'} min/km · longest {Math.max(0, ...runs.map((r) => r.km))} km</p></Card>
    <Card title="Distance"><Graph data={data} k="km" unit="km" bar /></Card>
    <Card title="Time"><Graph data={data} k="min" unit="min" bar /></Card>
    {[...runs].reverse().map((r) => <div key={r.id} className="card flex justify-between items-center">{r.date} · {r.km} km · {clock(r.sec / r.km)}/km{r.hr && ` · ${r.hr} bpm`}<Del click={() => up((d) => { d.runs = d.runs.filter((x) => x.id !== r.id) })} /></div>)}
  </>
}

function Body({ db, up }: P) {
  const [range, setRange] = useState(30)
  const data = Object.entries(db.days).filter(([d]) => d >= ago(range - 1)).sort().map(([d, v]) => ({ d: d.slice(5), kg: v.kg && +v.kg.toFixed(1), h: v.sleepMin && +(v.sleepMin / 60).toFixed(2) }))
  return <>
    <h1 className="text-3xl font-bold">Body and sleep</h1>
    <Card title="Log a day"><Add label="Save" save={(v) => up((d) => {
      const day = (d.days[v.date] ??= {})
      if (v.kg) day.kg = +v.kg
      if (v.h || v.m) day.sleepMin = +v.h * 60 + +v.m
    })}>
      <input name="date" type="date" defaultValue={key()} required /><input name="kg" type="number" step="0.1" min="20" placeholder="Weight kg" />
      <input name="h" type="number" min="0" max="23" placeholder="Sleep hrs" /><input name="m" type="number" min="0" max="59" placeholder="Sleep min" />
    </Add></Card>
    <Range value={range} set={setRange} />
    <Card title="Weight (kg)"><Graph data={data} k="kg" unit="kg" /></Card>
    <Card title="Sleep (hours, 8 h target)"><Graph data={data} k="h" unit="h" bar /></Card>
  </>
}

function Prefs({ db, up, set }: P) {
  const backup = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(db)], { type: 'application/json' })); a.download = `aurora-${key()}.json`; a.click(); URL.revokeObjectURL(a.href) }
  return <>
    <h1 className="text-3xl font-bold">Settings</h1>
    <Card title="Your name"><input aria-label="Your name" value={db.name} onChange={(e) => up((d) => { d.name = e.target.value })} /></Card>
    <Card title="Your data">
      <button className="pill" onClick={backup}>Export JSON backup</button>
      <label className="block">Import JSON backup<input type="file" accept=".json" onChange={async (e) => {
        const f = e.target.files?.[0]; if (!f) return
        try { const d = parseBackup(await f.text()); if (confirm('Replace all current data?')) set(d) } catch { alert('That file is not an Aurora Fit backup.') }
        e.target.value = ''
      }} /></label>
      <button className="text-red-300" onClick={() => confirm('Clear all data, including samples?') && set(empty())}>Clear all data</button>
    </Card>
  </>
}

export default function App() {
  const store = useDB()
  const [tab, setTab] = useState<(typeof tabs)[number][0]>('Today')
  const View = { Today, Workout, Goals, Habits, Runs, Body, Settings: Prefs }[tab]
  return <>
    <div className="sky" />
    <svg className="fixed top-[25vh] inset-x-0 w-full h-40 -z-10" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden><path fill="#030705" opacity=".8" d="M0 100V70L60 25l45 40 60-55 70 65 50-35 55 40 60-30v50Z" /></svg>
    <main className="max-w-3xl mx-auto p-4 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-28 md:pl-24 space-y-4"><View {...store} /></main>
    <nav className="fixed bottom-0 inset-x-0 md:top-0 md:right-auto md:w-20 md:flex-col flex justify-around bg-black/60 backdrop-blur-xl border-t md:border-r border-white/10 p-2 pb-[calc(.5rem+env(safe-area-inset-bottom))]">
      {tabs.map(([name, Icon]) => <button key={name} onClick={() => setTab(name)} className={`grid justify-items-center text-[10px] rounded-full px-2 py-1 ${name === 'Settings' ? 'md:mt-auto' : ''} ${tab === name ? 'bg-emerald-400/20 text-emerald-300' : 'text-gray-400'}`}><Icon size={20} />{name}</button>)}
    </nav>
  </>
}
