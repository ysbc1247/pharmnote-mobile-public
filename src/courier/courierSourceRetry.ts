export type CourierFulfillmentSource = 'external_supplier' | 'tenant_central' | 'vehicle_direct'

type Reload = () => Promise<unknown>

export interface CourierSourceReloads {
  accounts: Reload
  suppliers: Reload
  products: Reload
  balances: Reload
  displayItems: Reload
  centralSource: Reload
  centralCatalog: Reload
}

export function courierSourceReloaders(
  source: CourierFulfillmentSource,
  reloads: CourierSourceReloads,
): Reload[] {
  const shared = [reloads.accounts, reloads.products, reloads.displayItems]
  if (source === 'external_supplier') return [...shared, reloads.suppliers]
  if (source === 'tenant_central') return [...shared, reloads.centralSource, reloads.centralCatalog]
  return [...shared, reloads.balances]
}

export async function reloadCourierSource(
  source: CourierFulfillmentSource,
  reloads: CourierSourceReloads,
) {
  await Promise.all(courierSourceReloaders(source, reloads).map((reload) => reload()))
}

