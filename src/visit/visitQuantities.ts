import type { ProductVariant } from '../api/types'
import { primaryPackageUnit } from '../catalog/productPackUnits'

export type QuantityDirection = 'decrease' | 'increase'

type VisitQuantityVariant = Pick<ProductVariant, 'id' | 'packUnits' | 'salesIncrementQuantity'>

function nonNegativeInteger(value: number | undefined) {
  return Number.isFinite(value) ? Math.max(0, Math.trunc(value ?? 0)) : 0
}

export function visitQuantityStep(variant?: Pick<ProductVariant, 'packUnits' | 'salesIncrementQuantity'>) {
  const packageQuantity = primaryPackageUnit(variant)?.conversionQuantity
  if (packageQuantity) return packageQuantity

  const salesIncrement = variant?.salesIncrementQuantity
  return Number.isSafeInteger(salesIncrement) && (salesIncrement ?? 0) > 0 ? salesIncrement! : 1
}

export function changePieceQuantity(
  value: number,
  direction: QuantityDirection,
  step: number,
  max?: number,
) {
  const current = nonNegativeInteger(value)
  const increment = Math.max(1, nonNegativeInteger(step))
  const next = direction === 'increase'
    ? current + increment
    : Math.max(0, current - increment)

  return max === undefined ? next : Math.min(nonNegativeInteger(max), next)
}

export function changeVariantPieceQuantities(
  variants: VisitQuantityVariant[],
  quantities: Readonly<Record<string, number>>,
  direction: QuantityDirection,
) {
  return variants.reduce<Record<string, number>>((next, variant) => {
    next[variant.id] = changePieceQuantity(
      quantities[variant.id] ?? 0,
      direction,
      visitQuantityStep(variant),
    )
    return next
  }, {})
}
