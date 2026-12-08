import { isValidDate } from "@/lib/utils"

export interface VerificationEntry {
  id: string
  name: string
  date: string
  notifyDaysBefore?: number
  notified?: boolean
}

const STORAGE_KEY = "verificationSchedule"

export const loadEntries = (): VerificationEntry[] => {
  if (typeof window === "undefined") return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((e: unknown): e is VerificationEntry => !!e && typeof e === "object" && isValidDate((e as VerificationEntry).date))
      .map((e) => ({ ...e, id: String(e.id) }))
  } catch {
    return []
  }
}

export const saveEntries = (entries: VerificationEntry[]): void => {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sortEntries(entries)))
  } catch (error) {
    console.error("Ошибка сохранения записей поверки:", error)
  }
}

export const sortEntries = (entries: VerificationEntry[]): VerificationEntry[] => {
  return [...entries].sort((a, b) => a.date.localeCompare(b.date))
}

export const isDueSoon = (entry: VerificationEntry, daysBefore: number): boolean => {
  if (!isValidDate(entry.date)) return false
  const entryDate = new Date(entry.date)
  entryDate.setHours(0, 0, 0, 0)
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const diffDays = (entryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
  return diffDays >= 0 && diffDays <= daysBefore
}

/** Дата уведомления: дата поверки минус N дней в 08:00 по локальному времени. */
export const computeNotificationDate = (entryDate: string, daysBefore: number): Date => {
  const [year, month, day] = entryDate.split("-").map(Number)
  const d = new Date(year, month - 1, day, 0, 0, 0, 0) // локальная полночь
  d.setDate(d.getDate() - daysBefore)
  d.setHours(8, 0, 0, 0)
  return d
}
