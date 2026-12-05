import type { SaveVisitPreparationSnapshotRequest } from '../api/generated'
import type { VisitSession, VisitSessionLine } from '../api/types'
import type { VisitDraftSnapshot } from './visitDraftStore'
import type { PreparationDraftLine } from './visitPreparation'
import type { ResumableVisitStage } from './visitResumeStage'
import type { VisitReturnEditorDraft } from './visitReturnEditorDraft'

export function buildPreparationSnapshotRequest(
  drafts: Record<string, PreparationDraftLine>,
  expectedVersion: number,
  confirmPreparation: boolean,
): SaveVisitPreparationSnapshotRequest {
  return {
    expectedVersion: safeServerVersion(expectedVersion),
    confirmPreparation,
    lines: Object.values(drafts)
      .sort((left, right) => (
        `${left.productVariantId}:${left.lineType}`
          .localeCompare(`${right.productVariantId}:${right.lineType}`)
      ))
      .map((line) => ({
        productVariantId: line.productVariantId,
        ...(line.lineType === 'sale' && line.sourceOrderRequestId ? { sourceOrderRequestId: line.sourceOrderRequestId } : {}),
        lineType: line.lineType,
        requestedQuantity: line.requestedQuantity,
        saleUnitPrice: line.unitPrice,
        priceChangeReason: line.priceChangeReason?.trim() || null,
        note: line.note?.startsWith('price-change:') || line.note?.startsWith('original-sales-transaction:') ? null : line.note,
        originalSalesTransactionDetailId: line.lineType === 'return' ? line.originalSalesTransactionDetailId ?? null : null,
        returnReasonCode: line.lineType === 'return' ? line.returnReasonCode?.trim() || null : null,
        unlinkedReturnReason: line.lineType === 'return' && !line.originalSalesTransactionDetailId ? line.unlinkedReturnReason?.trim() || null : null,
      })),
  }
}

export function createVisitDraftSnapshot({
  accountId,
  visitSession,
  stage,
  drafts,
  secured,
  pendingSync,
  updatedAt = new Date().toISOString(),
  returnEditor,
}: {
  accountId: string
  visitSession: VisitSession
  stage: ResumableVisitStage
  drafts: Record<string, PreparationDraftLine>
  secured: Record<string, number>
  pendingSync: boolean
  updatedAt?: string
  returnEditor?: VisitReturnEditorDraft
}): VisitDraftSnapshot {
  return {
    schemaVersion: 2,
    accountId,
    visitSessionId: visitSession.id,
    serverVersion: safeServerVersion(visitSession.version),
    stage,
    drafts: normalizePreparationDrafts(drafts),
    secured: normalizeSecuredQuantities(secured),
    pendingSync,
    ...(returnEditor ? { returnEditor } : {}),
    updatedAt: Number.isFinite(Date.parse(updatedAt))
      ? updatedAt
      : new Date().toISOString(),
  }
}

export function shouldRecoverVisitDraft(
  snapshot: VisitDraftSnapshot,
  visitSession: VisitSession,
): boolean {
  if (
    visitSession.status !== 'draft'
    || snapshot.accountId !== visitSession.accountId
    || snapshot.visitSessionId !== visitSession.id
  ) return false
  if (snapshot.pendingSync) return true
  return snapshot.serverVersion === safeServerVersion(visitSession.version)
}

export function preparationDraftSignature(
  drafts: Record<string, PreparationDraftLine>,
): string {
  return JSON.stringify(Object.values(drafts)
    .sort((left, right) => left.productVariantId.localeCompare(right.productVariantId))
    .map((line) => ({
      productVariantId: line.productVariantId,
        sourceOrderRequestId: line.lineType === 'sale' ? line.sourceOrderRequestId ?? null : null,
      lineType: line.lineType,
      requestedQuantity: line.requestedQuantity,
      recommendedUnitPrice: line.recommendedUnitPrice,
      recommendedPriceSourceType: line.recommendedPriceSourceType ?? null,
      recommendedPriceSourceId: line.recommendedPriceSourceId ?? null,
      recommendedPriceReferenceDate: line.recommendedPriceReferenceDate ?? null,
      priceOverriddenByUserId: line.priceOverriddenByUserId ?? null,
      priceOverriddenAt: line.priceOverriddenAt ?? null,
      unitPrice: line.unitPrice,
      priceChangeReason: line.priceChangeReason?.trim() || null,
      note: line.note,
      originalSalesTransactionDetailId: line.originalSalesTransactionDetailId ?? null,
      returnReasonCode: line.returnReasonCode?.trim() || null,
      unlinkedReturnReason: line.unlinkedReturnReason?.trim() || null,
    })))
}

export function serverPreparationFingerprint(lines: VisitSessionLine[]): string {
  return JSON.stringify(lines
    .filter((line) => line.lineType === 'sale' || line.lineType === 'return')
    .sort((left, right) => (
      `${left.productVariantId}:${left.lineType}`
        .localeCompare(`${right.productVariantId}:${right.lineType}`)
    ))
    .map((line) => ({
      productVariantId: line.productVariantId,
        sourceOrderRequestId: line.lineType === 'sale' ? line.sourceOrderRequestId ?? null : null,
      lineType: line.lineType,
      requestedQuantity: line.requestedQuantity,
      recommendedUnitPrice: line.recommendedUnitPrice,
      recommendedPriceSourceType: line.recommendedPriceSourceType ?? null,
      recommendedPriceSourceId: line.recommendedPriceSourceId ?? null,
      recommendedPriceReferenceDate: line.recommendedPriceReferenceDate ?? null,
      priceOverriddenByUserId: line.priceOverriddenByUserId ?? null,
      priceOverriddenAt: line.priceOverriddenAt ?? null,
      unitPrice: line.saleUnitPrice,
      priceChangeReason: line.priceChangeReason?.trim() || null,
      note: line.note,
      originalSalesTransactionDetailId: line.originalSalesTransactionDetailId ?? null,
      returnReasonCode: line.returnReasonCode?.trim() || null,
      unlinkedReturnReason: line.unlinkedReturnReason?.trim() || null,
    })))
}

export function applySavedPreparation(
  drafts: Record<string, PreparationDraftLine>,
  lines: VisitSessionLine[],
): Record<string, PreparationDraftLine> {
  const savedByKey = new Map(lines
    .filter((line) => line.lineType === 'sale' || line.lineType === 'return')
    .map((line) => [`${line.productVariantId}:${line.lineType}`, line]))
  return Object.fromEntries(Object.entries(drafts).map(([variantId, draft]) => {
    const saved = savedByKey.get(`${draft.productVariantId}:${draft.lineType}`)
    if (!saved) return [variantId, draft]
    return [variantId, {
      ...draft,
      requestedQuantity: saved.requestedQuantity,
      sourceOrderRequestId: saved.sourceOrderRequestId ?? null,
      recommendedUnitPrice: saved.recommendedUnitPrice ?? draft.recommendedUnitPrice,
      recommendedPriceSourceType: saved.recommendedPriceSourceType ?? null,
      recommendedPriceSourceId: saved.recommendedPriceSourceId ?? null,
      recommendedPriceReferenceDate: saved.recommendedPriceReferenceDate ?? null,
      priceOverriddenByUserId: saved.priceOverriddenByUserId ?? null,
      priceOverriddenAt: saved.priceOverriddenAt ?? null,
      unitPrice: saved.saleUnitPrice ?? draft.unitPrice,
      priceChangeReason: saved.priceChangeReason,
      note: saved.note,
      originalSalesTransactionDetailId: saved.originalSalesTransactionDetailId,
      returnReasonCode: saved.returnReasonCode,
      unlinkedReturnReason: saved.originalSalesTransactionDetailId ? draft.unlinkedReturnReason : saved.unlinkedReturnReason ?? draft.unlinkedReturnReason,
    }]
  }))
}

function normalizePreparationDrafts(
  drafts: Record<string, PreparationDraftLine>,
): Record<string, PreparationDraftLine> {
  return Object.fromEntries(Object.entries(drafts).flatMap(([recordKey, value]) => {
    const line = value as Partial<PreparationDraftLine> | null | undefined
    const productVariantId = typeof line?.productVariantId === 'string'
      && line.productVariantId.trim()
      ? line.productVariantId
      : recordKey.trim()
    if (!productVariantId) return []

    const recommendedUnitPrice = nonNegativeNumber(line?.recommendedUnitPrice)
    const unitPrice = nonNegativeNumber(line?.unitPrice, recommendedUnitPrice)
    const normalized: PreparationDraftLine = {
      productVariantId,
      sourceOrderRequestId: line?.lineType !== 'return' && typeof line?.sourceOrderRequestId === 'string' ? line.sourceOrderRequestId : null,
      lineType: line?.lineType === 'return' ? 'return' : 'sale',
      requestedQuantity: nonNegativeInteger(line?.requestedQuantity),
      securedQuantity: nonNegativeInteger(line?.securedQuantity),
      recommendedUnitPrice,
      recommendedPriceSourceType: typeof line?.recommendedPriceSourceType === 'string' ? line.recommendedPriceSourceType : null,
      recommendedPriceSourceId: typeof line?.recommendedPriceSourceId === 'string' ? line.recommendedPriceSourceId : null,
      recommendedPriceReferenceDate: typeof line?.recommendedPriceReferenceDate === 'string' ? line.recommendedPriceReferenceDate : null,
      priceOverriddenByUserId: typeof line?.priceOverriddenByUserId === 'string' ? line.priceOverriddenByUserId : null,
      priceOverriddenAt: typeof line?.priceOverriddenAt === 'string' ? line.priceOverriddenAt : null,
      unitPrice,
      priceChangeReason: typeof line?.priceChangeReason === 'string'
        ? line.priceChangeReason
        : null,
      note: typeof line?.note === 'string' ? line.note : null,
      originalSalesTransactionDetailId: typeof line?.originalSalesTransactionDetailId === 'string' ? line.originalSalesTransactionDetailId : null,
      returnReasonCode: typeof line?.returnReasonCode === 'string' ? line.returnReasonCode : null,
      unlinkedReturnReason: typeof line?.unlinkedReturnReason === 'string' ? line.unlinkedReturnReason : null,
      remainingReturnQuantity: line?.remainingReturnQuantity == null ? null : nonNegativeInteger(line.remainingReturnQuantity),
      source: line?.source === 'recent' || line?.source === 'master'
        ? line.source
        : 'added',
      recentSoldAt: typeof line?.recentSoldAt === 'string'
        ? line.recentSoldAt
        : null,
      recentUnitPrice: line?.recentUnitPrice == null
        || !Number.isFinite(line.recentUnitPrice)
        || line.recentUnitPrice < 0
        ? null
        : line.recentUnitPrice,
    }
    return [[recordKey, normalized]]
  }))
}

function normalizeSecuredQuantities(
  secured: Record<string, number>,
): Record<string, number> {
  return Object.fromEntries(Object.entries(secured).flatMap(([variantId, quantity]) => (
    variantId.trim() ? [[variantId, nonNegativeInteger(quantity)]] : []
  )))
}

function safeServerVersion(value: unknown): number {
  return Number.isSafeInteger(value) && Number(value) >= 0 ? Number(value) : 0
}

function nonNegativeInteger(value: unknown): number {
  return Math.trunc(nonNegativeNumber(value))
}

function nonNegativeNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : fallback
}
