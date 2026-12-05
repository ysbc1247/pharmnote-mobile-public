export interface ProductVariant {
  id: string
  productId: string
  sku: string | null
  displayName: string
  specificationText: string | null
  baseUnit: string
  salesIncrementQuantity: number
  status: string
  packUnits: PackUnit[]
}

export interface PackUnit {
  id: string
  productVariantId: string
  name: string
  conversionQuantity: number
  defaultPurchase: boolean
  status: string
}

export interface Product {
  id: string
  code?: string | null
  name: string
  productNameAbbr?: string | null
  manufacturerName?: string | null
  categoryName?: string | null
  productFamilyId?: string | null
  familyDisplayOrder?: number | null
  defaultSalePrice: number
  status: string
  variants: ProductVariant[]
}

export interface ProductDisplayChild {
  productId: string
  productCode: string | null
  productName: string
  productNameAbbr?: string | null
  productVariantId: string
  variantCode: string | null
  variantName: string
  recommendedPrice: number | null
  priceSource: string | null
  priceEffectiveFrom: string | null
  salesIncrementQuantity: number
  sellable: boolean
}

export interface ProductDisplayItem {
  displayItemType: 'product' | 'family'
  productFamilyId: string | null
  productId: string | null
  displayName: string
  categoryName: string | null
  priceDisplayMode: 'main_card' | 'type_selector'
  childMatchHint: string | null
  childProducts: ProductDisplayChild[]
}

export interface StockBalance {
  id: string
  stockLocationId: string
  stockLocationName: string | null
  stockLocationType: string | null
  productVariantId: string
  productVariantName: string | null
  productVariantSku: string | null
  quantity: number
  averageUnitCost: number | null
  lastMovementAt: string | null
}

export interface VisitSessionLine {
  sourceOrderRequestId?: string | null
  id: string
  productVariantId: string
  lineType: 'sale' | 'return' | 'sample'
  requestedQuantity: number
  vehicleAvailableSnapshot: number
  securedQuantity: number
  saleQuantity: number
  backorderQuantity: number
  recommendedUnitPrice: number | null
  recommendedPriceSourceType?: string | null
  recommendedPriceSourceId?: string | null
  recommendedPriceReferenceDate?: string | null
  priceOverriddenByUserId?: string | null
  priceOverriddenAt?: string | null
  saleUnitPrice: number | null
  priceChangeReason?: string | null
  note: string | null
  originalSalesTransactionDetailId?: string | null
  returnReasonCode?: string | null
  unlinkedReturnReason?: string | null
}

export interface VisitSession {
  id: string
  accountId: string
  salesRepUserId: string
  visitScheduleId: string | null
  status: string
  startedAt: string
  lastSavedAt: string
  finalizedAt: string | null
  vehicleCheckedAt: string | null
  preparationConfirmedAt: string | null
  clientConfirmedAt: string | null
  clientConfirmationMethod: string | null
  restockCompletedAt: string | null
  restockCompletedByUserId: string | null
  saleAmount: number
  returnAmount: number
  sampleAmount: number
  paymentAmount: number
  receivableBalanceAfter: number | null
  note: string | null
  version: number
  details: VisitSessionLine[]
}
