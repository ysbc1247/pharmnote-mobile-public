import type { Product, ProductDisplayItem } from '../api/types'

/** Entry eligibility is independent of current price and historical visibility. */
export function activeEntryProducts(products: Product[]): Product[] {
  return products.filter((product) => product.status === 'active')
    .map((product) => ({ ...product, variants: product.variants.filter((variant) => variant.status === 'active') }))
    .filter((product) => product.variants.length > 0)
}

export function entryVariantIds(products: Product[]): Set<string> {
  return new Set(activeEntryProducts(products).flatMap((product) => product.variants.map((variant) => variant.id)))
}

export function activeEntryDisplayItems(items: ProductDisplayItem[], eligible: Set<string>): ProductDisplayItem[] {
  return items.map((item) => ({ ...item, childProducts: item.childProducts.filter((child) => eligible.has(child.productVariantId)) }))
    .filter((item) => item.childProducts.length > 0)
}
