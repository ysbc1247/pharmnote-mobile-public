export function keypadValue(
  current: string,
  key: string,
  maxLength: number,
  replaceExistingOnDigit = false,
) {
  if (key === 'C') return '0'
  if (key === '⌫') return current.slice(0, -1) || '0'
  if (replaceExistingOnDigit && /^\d$/.test(key)) return key
  const next = `${current}${key}`.replace(/^0+(?=\d)/, '')
  return next.slice(0, maxLength)
}

export interface PriceKeypadDraft {
  value: string
  replaceExistingOnDigit: boolean
}

export function beginPriceKeypadDraft(value: string | number): PriceKeypadDraft {
  return {
    value: String(value || 0),
    replaceExistingOnDigit: true,
  }
}

export function updatePriceKeypadDraft(
  draft: PriceKeypadDraft,
  key: string,
): PriceKeypadDraft {
  if (key === 'C') return { value: '0', replaceExistingOnDigit: false }
  if (key === '⌫') return { value: draft.value.slice(0, -1) || '0', replaceExistingOnDigit: false }
  if (!/^\d$/.test(key) && key !== '.') return draft
  const current = draft.replaceExistingOnDigit ? '0' : draft.value
  if (key === '.' && current.includes('.')) return { ...draft, replaceExistingOnDigit: false }
  const next = `${current}${key}`.replace(/^0+(?=\d)/, '')
  if (!/^\d{1,14}(?:\.\d{0,4})?$/.test(next)) return { ...draft, replaceExistingOnDigit: false }
  return {
    value: next,
    replaceExistingOnDigit: false,
  }
}

export function commitPriceKeypadDraft(draft: PriceKeypadDraft): number {
  const value = Number(draft.value)
  return Number.isFinite(value) && value >= 0 ? value : 0
}
