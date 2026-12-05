import type { SalesTransactionResponse } from '../api/generated'
import type { PreparationDraftLine } from './visitPreparation'

export const RETURN_REASON_OPTIONS = [
  '포장 손상·제품 불량',
  '유효기간 임박·경과',
  '재고 정리',
  '오배송·주문 착오',
] as const

export const DEFAULT_UNLINKED_RETURN_REASON = '도입 전 거래 · 최근 납품단가'

export interface EligibleReturnSale {
  detailId: string
  transactionId: string
  productVariantId: string
  transactionAt: string | null
  remainingQuantity: number
  unitPrice: number
}

/** A missing server remainder is unknown, never the original sold quantity. */
export function eligibleReturnSales(sales: SalesTransactionResponse[], accountId: string, variantId?: string): EligibleReturnSale[] {
  return sales.flatMap((sale) => {
    if (sale.accountId !== accountId || sale.status !== 'posted' || sale.transactionType === 'return'
      || sale.transactionType === 'reversal' || !sale.id) return []
    return (sale.details ?? []).flatMap((line) => {
      if (!line.id || !line.productVariantId || line.lineType !== 'sale'
        || (variantId && line.productVariantId !== variantId)
        || !Number.isSafeInteger(line.remainingReturnQuantity) || Number(line.remainingReturnQuantity) <= 0
        || !Number.isFinite(line.unitPriceSnapshot) || Number(line.unitPriceSnapshot) < 0) return []
      return [{ detailId: line.id, transactionId: sale.id!, productVariantId: line.productVariantId,
        transactionAt: sale.transactionAt ?? null, remainingQuantity: line.remainingReturnQuantity!, unitPrice: line.unitPriceSnapshot! }]
    })
  }).sort((a, b) => String(b.transactionAt).localeCompare(String(a.transactionAt)))
}

export function linkedReturnChange(original: EligibleReturnSale): Partial<PreparationDraftLine> {
  return {
    originalSalesTransactionDetailId: original.detailId,
    remainingReturnQuantity: original.remainingQuantity,
    recommendedUnitPrice: original.unitPrice,
    unitPrice: original.unitPrice,
    priceChangeReason: null,
    note: null,
  }
}

export function preparationReturnIssue(line: PreparationDraftLine): string | null {
  if (line.lineType !== 'return' || line.requestedQuantity <= 0) return null
  if (!line.returnReasonCode?.trim()) return '반품 사유를 입력해 주세요.'
  if (!line.originalSalesTransactionDetailId && !line.unlinkedReturnReason?.trim()) return '원 거래 미연결 사유와 단가 근거를 입력해 주세요.'
  if (line.originalSalesTransactionDetailId && line.remainingReturnQuantity != null
    && line.requestedQuantity > line.remainingReturnQuantity) return '반품수량은 원 거래의 반품 가능수량을 넘을 수 없습니다.'
  return null
}

/** Preserve a supplemental return when the same variant also has a sale. */
export function preparationRecordKey(variantId: string, lineType: string, hasSale: boolean): string {
  return lineType === 'return' && hasSale ? `${variantId}:return` : variantId
}
