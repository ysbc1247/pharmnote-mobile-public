import { activeEntryProducts } from '../catalog/entryEligibility'
import { DEFAULT_UNLINKED_RETURN_REASON, preparationRecordKey, preparationReturnIssue } from './visitReturns'
import type {
  AccountProductMappingResponse,
  SalesTransactionResponse,
} from '../api/generated'
import type {
  Product,
  StockBalance,
  VisitSessionLine,
} from '../api/types'

export type PreparationLineType = 'sale' | 'return'
export type PreparationSource = 'recent' | 'master' | 'added'

export interface PreparationDraftLine {
  sourceOrderRequestId?: string | null
  productVariantId: string
  lineType: PreparationLineType
  requestedQuantity: number
  securedQuantity: number
  recommendedUnitPrice: number
  recommendedPriceSourceType?: string | null
  recommendedPriceSourceId?: string | null
  recommendedPriceReferenceDate?: string | null
  priceOverriddenByUserId?: string | null
  priceOverriddenAt?: string | null
  unitPrice: number
  priceChangeReason?: string | null
  note: string | null
  originalSalesTransactionDetailId?: string | null
  returnReasonCode?: string | null
  unlinkedReturnReason?: string | null
  remainingReturnQuantity?: number | null
  source: PreparationSource
  recentSoldAt: string | null
  recentUnitPrice: number | null
}

export function preparationReturnChange(line: PreparationDraftLine): Partial<PreparationDraftLine> {
  const returning = line.lineType !== 'return'
  return {
    lineType: returning ? 'return' : 'sale',
    sourceOrderRequestId: null,
    originalSalesTransactionDetailId: null,
    returnReasonCode: null,
    unlinkedReturnReason: returning ? line.unlinkedReturnReason ?? DEFAULT_UNLINKED_RETURN_REASON : null,
    remainingReturnQuantity: null,
    ...(line.note?.startsWith('original-sales-transaction:') ? { note: null } : {}),
  }
}

export interface PreparationProductGroup {
  product: Product
  lines: PreparationDraftLine[]
}

export interface PickingProductGroup {
  product: Product
  lines: VisitSessionLine[]
}

export interface PickingDisplayGroup {
  id: string
  productFamilyId: string | null
  products: PickingProductGroup[]
}

export type PreparationPriceIssue = 'invalid_price' | 'missing_reason' | null

function safeQuantity(value: number | undefined) {
  return Number.isFinite(value) ? Math.max(0, Math.trunc(value ?? 0)) : 0
}

export function preparationPriceIssue(
  line: Pick<PreparationDraftLine, 'priceChangeReason' | 'recommendedUnitPrice' | 'unitPrice'> & Partial<Pick<PreparationDraftLine, 'lineType'>>,
): PreparationPriceIssue {
  if (!Number.isFinite(line.unitPrice) || (line.lineType === 'return' ? line.unitPrice < 0 : line.unitPrice <= 0)) return 'invalid_price'
  if (line.lineType !== 'return' && line.unitPrice !== line.recommendedUnitPrice && !line.priceChangeReason?.trim()) return 'missing_reason'
  return null
}

export function preparationPricesReadyForSync(
  drafts: Record<string, PreparationDraftLine>,
) {
  return Object.values(drafts)
    .filter((line) => line.requestedQuantity > 0)
    .every((line) => preparationPriceIssue(line) === null && preparationReturnIssue(line) === null)
}

export function seedPreparationDrafts({
  existingLines,
  mappings,
  products,
  sales,
}: {
  existingLines: VisitSessionLine[]
  mappings: AccountProductMappingResponse[]
  products: Product[]
  sales: SalesTransactionResponse[]
}) {
  const sortedSales = [...sales]
    .filter((transaction) => transaction.status === 'posted')
    .sort((left, right) => String(right.transactionAt ?? '').localeCompare(String(left.transactionAt ?? '')))
  const recentByVariant = new Map<string, {
    quantity: number
    transactionAt: string | null
    unitPrice: number
  }>()
  for (const transaction of sortedSales) {
    for (const detail of transaction.details ?? []) {
      const variantId = detail.productVariantId
      if (!variantId || recentByVariant.has(variantId) || detail.lineType !== 'sale') continue
      recentByVariant.set(variantId, {
        quantity: safeQuantity(detail.quantity),
        transactionAt: transaction.transactionAt ?? null,
        unitPrice: detail.unitPriceSnapshot ?? 0,
      })
    }
  }

  const productByVariant = new Map<string, Product>()
  for (const product of products) {
    for (const variant of product.variants ?? []) productByVariant.set(variant.id, product)
  }
  const mappedProductIds = new Set(
    mappings
      .filter((mapping) => mapping.status === 'active')
      .map((mapping) => mapping.productId)
      .filter((productId): productId is string => Boolean(productId)),
  )
  const recentProductIds = new Set(
    [...recentByVariant.keys()]
      .map((variantId) => productByVariant.get(variantId)?.id)
      .filter((productId): productId is string => Boolean(productId)),
  )
  const existingByVariant = new Map(existingLines.filter((line) => line.lineType !== 'sample')
    .sort((a, b) => Number(a.lineType === 'sale') - Number(b.lineType === 'sale'))
    .map((line) => [line.productVariantId, line]))
  const selectedProductIds = new Set([
    ...recentProductIds,
    ...mappedProductIds,
    ...existingLines
      .map((line) => productByVariant.get(line.productVariantId)?.id)
      .filter((productId): productId is string => Boolean(productId)),
  ])
  const fallback = activeEntryProducts(products)[0]
  if (selectedProductIds.size === 0 && fallback) selectedProductIds.add(fallback.id)

  const drafts: Record<string, PreparationDraftLine> = {}
  for (const product of products) {
    if (!selectedProductIds.has(product.id)) continue
    const mapping = mappings.find((item) => item.productId === product.id && item.status === 'active')
    for (const variant of product.variants ?? []) {
      const recent = recentByVariant.get(variant.id)
      const existing = existingByVariant.get(variant.id)
      if (!existing && (product.status !== 'active' || variant.status !== 'active')) continue
      const legacyPersistedReason = existing?.note?.startsWith('price-change:')
        ? existing.note.slice(13)
        : null
      const persistedReason = existing?.priceChangeReason ?? legacyPersistedReason
      // The server owns the recommendation baseline; an actual edited price
      // must never be promoted into a new recommendation on draft recovery.
      const recommendedUnitPrice = existing?.recommendedUnitPrice
        ?? recent?.unitPrice
        ?? mapping?.accountDefaultPrice
        ?? product.defaultSalePrice
      drafts[variant.id] = {
        productVariantId: variant.id,
        sourceOrderRequestId: existing?.sourceOrderRequestId ?? null,
        lineType: existing?.lineType === 'return' ? 'return' : 'sale',
        requestedQuantity: existing?.requestedQuantity ?? recent?.quantity ?? 0,
        securedQuantity: existing?.securedQuantity ?? 0,
        recommendedUnitPrice,
        recommendedPriceSourceType: existing?.recommendedPriceSourceType ?? null,
        recommendedPriceSourceId: existing?.recommendedPriceSourceId ?? null,
        recommendedPriceReferenceDate: existing?.recommendedPriceReferenceDate ?? null,
        priceOverriddenByUserId: existing?.priceOverriddenByUserId ?? null,
        priceOverriddenAt: existing?.priceOverriddenAt ?? null,
        unitPrice: existing?.saleUnitPrice ?? recommendedUnitPrice,
        priceChangeReason: persistedReason,
        note: existing?.note ?? null,
        originalSalesTransactionDetailId: existing?.originalSalesTransactionDetailId ?? null,
        returnReasonCode: existing?.returnReasonCode ?? null,
        unlinkedReturnReason: existing?.unlinkedReturnReason ?? null,
        source: recent ? 'recent' : 'master',
        recentSoldAt: recent?.transactionAt ?? null,
        recentUnitPrice: recent?.unitPrice ?? null,
      }
    }
  }
  for (const line of existingLines.filter((line) => line.lineType === 'return')) {
    const primary = drafts[line.productVariantId]
    if (!primary || primary.lineType !== 'sale') continue
    drafts[preparationRecordKey(line.productVariantId, 'return', true)] = {
      ...primary, sourceOrderRequestId: null, lineType: 'return', requestedQuantity: line.requestedQuantity,
      securedQuantity: line.securedQuantity, recommendedUnitPrice: line.recommendedUnitPrice ?? primary.recommendedUnitPrice,
      unitPrice: line.saleUnitPrice ?? primary.unitPrice, priceChangeReason: line.priceChangeReason,
      recommendedPriceSourceType: line.recommendedPriceSourceType,
      recommendedPriceSourceId: line.recommendedPriceSourceId,
      recommendedPriceReferenceDate: line.recommendedPriceReferenceDate,
      priceOverriddenByUserId: line.priceOverriddenByUserId,
      priceOverriddenAt: line.priceOverriddenAt,
      originalSalesTransactionDetailId: line.originalSalesTransactionDetailId,
      returnReasonCode: line.returnReasonCode, unlinkedReturnReason: line.unlinkedReturnReason, note: line.note,
    }
  }
  return drafts
}

export function addPreparationProduct(
  current: Record<string, PreparationDraftLine>,
  product: Product,
) {
  const next = { ...current }
  for (const variant of activeEntryProducts([product])[0]?.variants ?? []) {
    next[variant.id] ??= {
      productVariantId: variant.id,
      lineType: 'sale',
      requestedQuantity: 0,
      securedQuantity: 0,
      recommendedUnitPrice: product.defaultSalePrice,
      unitPrice: product.defaultSalePrice,
      priceChangeReason: null,
      note: null,
      source: 'added',
      recentSoldAt: null,
      recentUnitPrice: null,
    }
  }
  return next
}

export function removePreparationProduct(
  current: Record<string, PreparationDraftLine>,
  product: Product,
) {
  const variantIds = new Set((product.variants ?? []).map((variant) => variant.id))
  return Object.fromEntries(
    Object.entries(current).filter(([, line]) => !variantIds.has(line.productVariantId)),
  )
}

export function removePreparationVariant(
  current: Record<string, PreparationDraftLine>,
  variantId: string,
) {
  if (!current[variantId]) return current
  const next = { ...current }
  for (const [key, line] of Object.entries(next)) if (line.productVariantId === variantId) delete next[key]
  return next
}

export function restorePreparationVariant(
  current: Record<string, PreparationDraftLine>,
  product: Product,
  variantId: string,
  previous?: PreparationDraftLine,
) {
  if (current[variantId] || !activeEntryProducts([product])[0]?.variants.some((variant) => variant.id === variantId)) return current
  return {
    ...current,
    [variantId]: previous ?? {
      productVariantId: variantId,
      lineType: 'sale',
      requestedQuantity: 0,
      securedQuantity: 0,
      recommendedUnitPrice: product.defaultSalePrice,
      unitPrice: product.defaultSalePrice,
      priceChangeReason: null,
      note: null,
      source: 'added',
      recentSoldAt: null,
      recentUnitPrice: null,
    },
  }
}

export function applyIndependentProductPriceChange(
  current: Record<string, PreparationDraftLine>,
  product: Product,
  change: Pick<Partial<PreparationDraftLine>, 'unitPrice' | 'priceChangeReason' | 'note'>,
) {
  const next = { ...current }
  for (const variant of product.variants ?? []) {
    if (next[variant.id]?.lineType === 'sale' && next[variant.id].requestedQuantity > 0) next[variant.id] = { ...next[variant.id], ...change }
  }
  return next
}

export function groupPreparationDrafts(
  products: Product[],
  drafts: Record<string, PreparationDraftLine>,
) {
  return products.flatMap<PreparationProductGroup>((product) => {
    const variantIds = new Set((product.variants ?? []).map((variant) => variant.id))
    const lines = Object.values(drafts).filter((line) => variantIds.has(line.productVariantId))
    return lines.length ? [{ product, lines }] : []
  })
}

export function groupPickingLines(
  products: Product[],
  lines: VisitSessionLine[],
  activeProductFamilyIds: Set<string>,
): PickingDisplayGroup[] {
  const groups = new Map<string, PickingDisplayGroup>()

  for (const product of products) {
    const variantIds = new Set((product.variants ?? []).map((variant) => variant.id))
    const productLines = lines.filter((line) => variantIds.has(line.productVariantId))
    if (productLines.length === 0) continue

    const productFamilyId = product.productFamilyId && activeProductFamilyIds.has(product.productFamilyId)
      ? product.productFamilyId
      : null
    const id = productFamilyId ? `family:${productFamilyId}` : `product:${product.id}`
    const group = groups.get(id) ?? { id, productFamilyId, products: [] }
    group.products.push({ product, lines: productLines })
    groups.set(id, group)
  }

  return [...groups.values()].map((group) => ({
    ...group,
    products: group.productFamilyId
      ? [...group.products].sort((left, right) =>
        (left.product.familyDisplayOrder ?? Number.MAX_SAFE_INTEGER)
          - (right.product.familyDisplayOrder ?? Number.MAX_SAFE_INTEGER))
      : group.products,
  }))
}

export function vehicleAvailabilityByVariant(balances: StockBalance[]) {
  const vehicleRows = balances.filter((balance) => balance.stockLocationType === 'vehicle')
  const rows = vehicleRows.length ? vehicleRows : balances
  const quantities = new Map<string, number>()
  for (const balance of rows) {
    quantities.set(
      balance.productVariantId,
      (quantities.get(balance.productVariantId) ?? 0) + safeQuantity(balance.quantity),
    )
  }
  return quantities
}

export function defaultSecuredQuantity(requested: number, available: number) {
  return Math.min(safeQuantity(requested), safeQuantity(available))
}

export function clampSecuredQuantity(requested: number, available: number, value: number) {
  return Math.min(
    safeQuantity(requested),
    safeQuantity(available),
    safeQuantity(value),
  )
}
