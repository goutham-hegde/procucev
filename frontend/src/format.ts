/** 83 -> "1:23" */
export function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** 83 -> "1 min 23 s", 45 -> "45 s" */
export function spoken(seconds: number) {
  if (seconds < 60) return `${seconds} s`
  const s = seconds % 60
  return s ? `${Math.floor(seconds / 60)} min ${s} s` : `${Math.floor(seconds / 60)} min`
}

export function wordCount(text: string) {
  return text.trim() ? text.trim().split(/\s+/).length : 0
}

export type Script = 'Hindi' | 'English' | 'Hindi + English'

/** Rough language label from the letters used; enough for a badge. */
export function scriptOf(text: string): Script | null {
  const devanagari = (text.match(/[ऀ-ॿ]/g) ?? []).length
  const latin = (text.match(/[A-Za-z]/g) ?? []).length
  const total = devanagari + latin
  if (total < 3) return null
  const share = devanagari / total
  if (share > 0.85) return 'Hindi'
  if (share < 0.15) return 'English'
  return 'Hindi + English'
}

const time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
const day = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' })
const dayYear = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
const full = new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'short' })

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

/** "Just now", "12 min ago", "Today, 2:05 PM", "Yesterday, 9:30 AM", "3 Dec" */
export function relativeTime(iso: string, now = new Date()) {
  const date = new Date(iso)
  const seconds = (now.getTime() - date.getTime()) / 1000
  if (seconds < 45) return 'Just now'
  if (seconds < 3600) return `${Math.max(1, Math.round(seconds / 60))} min ago`
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000)
  if (days === 0) return `Today, ${time.format(date)}`
  if (days === 1) return `Yesterday, ${time.format(date)}`
  return date.getFullYear() === now.getFullYear() ? day.format(date) : dayYear.format(date)
}

export const fullDate = (iso: string) => full.format(new Date(iso))

/** The preview line under a title, without repeating the words the title was made from. */
export function snippet(title: string, content: string) {
  const stem = title.replace(/(…|\.\.\.)$/, '').trim()
  const rest = stem && content.startsWith(stem) ? content.slice(stem.length) : content
  return rest.replace(/\s+/g, ' ').trim().slice(0, 160)
}

export function downloadText(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename.replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) + '.txt'
  link.click()
  URL.revokeObjectURL(url)
}
