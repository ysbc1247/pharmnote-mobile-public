// Local editor values are separate from acknowledged server preparation lines.
export interface ReturnEditorLine {
  price: number
  quantity: number
  productVariantId?: string
  originalSalesTransactionDetailId?: string | null
  returnReasonCode?: string | null
  unlinkedReturnReason?: string | null
  remainingReturnQuantity?: number | null
  recommendedUnitPrice?: number
  recommendedPriceSourceType?: string | null
  recommendedPriceSourceId?: string | null
  recommendedPriceReferenceDate?: string | null
  priceChangeReason?: string | null
}

export interface VisitReturnEditorDraft {
  selection: string
  lines: Record<string, Record<string, ReturnEditorLine>>
}

export function emptyReturnEditorDraft(): VisitReturnEditorDraft {
  return { selection: 'unlinked', lines: {} }
}

export function isReturnEditorDraft(value: unknown): value is VisitReturnEditorDraft {
  if (!value || typeof value !== 'object') return false
  const draft = value as Partial<VisitReturnEditorDraft>
  const validSelection = (key: string) => key === 'unlinked' || (key.startsWith('linked:') && key.length > 7)
  return typeof draft.selection === 'string' && validSelection(draft.selection)
    && Boolean(draft.lines) && typeof draft.lines === 'object' && !Array.isArray(draft.lines)
    && Object.entries(draft.lines!).every(([key, rows]) => validSelection(key)
      && Boolean(rows) && typeof rows === 'object' && !Array.isArray(rows)
      && Object.entries(rows).every(([id, line]) => Boolean(id) && isLine(line)))
}

function isLine(value: unknown): value is ReturnEditorLine {
  if (!value || typeof value !== 'object') return false
  const line = value as Partial<ReturnEditorLine>
  const number = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0
  return number(line.price) && number(line.quantity) && Number.isSafeInteger(line.quantity)
    && (line.recommendedUnitPrice == null || number(line.recommendedUnitPrice))
    && (line.remainingReturnQuantity == null || number(line.remainingReturnQuantity))
    && ['productVariantId', 'originalSalesTransactionDetailId', 'returnReasonCode', 'unlinkedReturnReason', 'recommendedPriceSourceType', 'recommendedPriceSourceId', 'recommendedPriceReferenceDate', 'priceChangeReason']
      .every((key) => { const field = line[key as keyof ReturnEditorLine]; return field == null || typeof field === 'string' })
}
