import type { ProductVariant } from '../api/types'

export function primaryPackageUnit(variant?: Pick<ProductVariant, 'packUnits'>) {
  return variant?.packUnits
    .filter((unit) => unit.status === 'active' && Number.isSafeInteger(unit.conversionQuantity) && unit.conversionQuantity > 1)
    .sort((left, right) => Number(right.defaultPurchase) - Number(left.defaultPurchase) || left.conversionQuantity - right.conversionQuantity)[0]
}
