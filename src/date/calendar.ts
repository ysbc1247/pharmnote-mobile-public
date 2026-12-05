/** Business dates stay as ISO DATE strings; device time zones never shift a day. */
export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '0001-01-01') return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function isDateInRange(value: string, minDate?: string, maxDate?: string): boolean {
  return isIsoDate(value)
    && (!minDate || (isIsoDate(minDate) && value >= minDate))
    && (!maxDate || (isIsoDate(maxDate) && value <= maxDate))
}

export function clampCalendarDate(value: string, today: string, minDate?: string, maxDate?: string): string {
  let date = isIsoDate(value) ? value : today
  if (minDate && isIsoDate(minDate) && date < minDate) date = minDate
  if (maxDate && isIsoDate(maxDate) && date > maxDate) date = maxDate
  return date
}

export function shiftCalendarMonth(value: string, delta: number): string {
  const date = new Date(`${value.slice(0, 7)}-01T00:00:00Z`)
  date.setUTCMonth(date.getUTCMonth() + delta)
  const next = date.toISOString().slice(0, 10)
  return isIsoDate(next) ? next : value.slice(0, 7) + '-01'
}

/** Six stable seven-cell rows keep every month and selected state aligned. */
export function calendarWeeks(value: string): Array<Array<string | null>> {
  const first = `${value.slice(0, 7)}-01`
  const offset = new Date(`${first}T00:00:00Z`).getUTCDay()
  const last = new Date(`${first}T00:00:00Z`)
  last.setUTCMonth(last.getUTCMonth() + 1)
  last.setUTCDate(0)
  const days = last.getUTCDate()
  return Array.from({ length: 6 }, (_, week) => Array.from({ length: 7 }, (_, weekday) => {
    const day = week * 7 + weekday - offset + 1
    return day > 0 && day <= days ? `${value.slice(0, 7)}-${String(day).padStart(2, '0')}` : null
  }))
}
