import { useEffect, useState } from 'react'
export type Task = { id: string; title: string; date: string; time: string; done: boolean }
export type Scope = 'daily' | 'monthly' | 'yearly'
export type Habit = { id: string; name: string; scope: Scope; target: number; goalId?: string; time?: string }
export type Goal = { id: string; title: string; why: string; month: string; steps: { id: string; text: string; done: boolean }[]; target: number; habitId: string }
export type Run = { id: string; date: string; km: number; sec: number; hr?: number }
export type Day = { kg?: number; sleepMin?: number; water?: number }
export type DB = { name: string; tasks: Task[]; habits: Habit[]; log: Record<string, Record<string, number>>; goals: Goal[]; runs: Run[]; days: Record<string, Day> }

export const uid = () => Math.random().toString(36).slice(2, 9)
export const key = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const ago = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return key(d) }
export const empty = (): DB => ({ name: 'there', tasks: [], habits: [], log: {}, goals: [], runs: [], days: {} })
const sample = (): DB => ({
  ...empty(),
  tasks: [{ id: 't1', title: 'Leg day', date: key(), time: '07:00', done: false }],
  habits: [{ id: 'h1', name: 'Read 10 pages', scope: 'daily', target: 1 }],
  log: { h1: { [ago(1)]: 1, [ago(2)]: 1 } },
  goals: [{ id: 'g1', title: 'Run 500 km', why: '', month: '2027-12', steps: [{ id: 's1', text: 'Run 3 times a week', done: false }], target: 0, habitId: '' }],
  runs: [{ id: 'r1', date: ago(2), km: 5, sec: 1710 }, { id: 'r2', date: ago(6), km: 7.2, sec: 2590 }],
  days: Object.fromEntries([6, 5, 4, 3, 2, 1, 0].map((n) => [ago(n), { kg: 75 + n * 0.15, sleepMin: 420 + ((n * 23) % 70) }])),
})
const valid = (d: any): d is DB => !!d && Array.isArray(d.tasks) && Array.isArray(d.habits) && Array.isArray(d.goals) && Array.isArray(d.runs) && !!d.days && !!d.log
export const parseBackup = (s: string) => { const d = JSON.parse(s); if (!valid(d)) throw new Error('bad'); return d }
export function useDB() {
  const [db, set] = useState<DB>(() => { try { return parseBackup(localStorage.getItem('aurora')!) } catch { return sample() } })
  useEffect(() => localStorage.setItem('aurora', JSON.stringify(db)), [db])
  const up = (fn: (d: DB) => void) => set((old) => { const d = structuredClone(old); fn(d); return d })
  return { db, up, set }
}
// habit progress and streaks
const size = { daily: 10, monthly: 7, yearly: 4 }
export const count = (db: DB, id: string, period: string) => Object.entries(db.log[id] ?? {}).reduce((a, [d, n]) => (d.startsWith(period) ? a + n : a), 0)
export function streaks(db: DB, h: Habit) {
  const periods = [...new Set(Array.from({ length: 1500 }, (_, i) => ago(i).slice(0, size[h.scope])))]
  let run = 0, best = 0, current: number | null = null
  periods.forEach((p, i) => {
    if (count(db, h.id, p) >= h.target) best = Math.max(best, ++run)
    else if (i > 0) { current ??= run; run = 0 }
  })
  return { now: count(db, h.id, periods[0]), current: current ?? run, best }
}
