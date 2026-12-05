import type { PreparationDraftLine } from './visitPreparation'

/** A return retains a positive piece count but must never inflate pharmacy need. */
export function preparationQuantitySummary(lines: ReadonlyArray<Pick<PreparationDraftLine, 'lineType' | 'requestedQuantity'>>) {
  const sale = lines.filter((line) => line.lineType === 'sale').reduce((sum, line) => sum + line.requestedQuantity, 0)
  const returned = lines.filter((line) => line.lineType === 'return').reduce((sum, line) => sum + line.requestedQuantity, 0)
  return { sale, returned, total: sale + returned, label: returned > 0 ? `${sale > 0 ? `필요 ${sale}개 · ` : ''}반품 ${returned}개` : `필요 ${sale}개` }
}
