export function filterVisitVariants<T extends { displayName: string }>(
  variants: T[],
  search: string,
) {
  const normalized = search.trim().toLocaleLowerCase('ko-KR')
  if (!normalized) return variants
  return variants.filter((variant) =>
    variant.displayName.toLocaleLowerCase('ko-KR').includes(normalized),
  )
}

export function familyChildDisplayLabel(
  familyName: string,
  productName: string,
  productNameAbbr?: string | null,
  variantName?: string | null,
) {
  const label = productNameAbbr?.trim() || productName.trim()
  const normalizedFamily = familyName.trim()
  const relativeProductLabel = normalizedFamily && label.startsWith(normalizedFamily)
    ? label
      .slice(normalizedFamily.length)
      .replace(/^[\s·-]+/, '')
      .trim()
    : label
  const variantLabel = variantName?.trim()
  if (!variantLabel || variantLabel === '기본' || /^옵션\s+\d+$/u.test(variantLabel)) {
    return relativeProductLabel || label
  }
  if (!relativeProductLabel) return variantLabel
  if (relativeProductLabel.localeCompare(variantLabel, 'ko-KR', { sensitivity: 'base' }) === 0) {
    return relativeProductLabel
  }
  return `${relativeProductLabel} · ${variantLabel}`
}

export function visitSearchActionLabel(added: boolean) {
  return added ? '담김' : '＋ 추가'
}

export function resolveVisitStep({
  clientConfirmed,
  finalized,
  settlementReady,
  vehicleChecked,
}: {
  clientConfirmed: boolean
  finalized: boolean
  settlementReady: boolean
  vehicleChecked: boolean
}) {
  if (!vehicleChecked) return 1
  if (!settlementReady) return 2
  if (!finalized) return 3
  if (!clientConfirmed) return 4
  return 5
}
