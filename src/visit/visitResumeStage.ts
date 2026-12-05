import type { VisitSession } from '../api/types'

export type ResumableVisitStage = 'needs' | 'picking' | 'cart' | 'signature'

const stageDetails: Record<ResumableVisitStage, { label: string; step: number }> = {
  needs: { label: '보충수량', step: 1 },
  picking: { label: '차량확인', step: 2 },
  cart: { label: '판매·수금', step: 3 },
  signature: { label: '고객 서명', step: 4 },
}

export function persistedVisitStage(stage: string): ResumableVisitStage {
  if (stage === 'picking' || stage === 'signature') return stage
  if (stage === 'cart' || stage === 'return' || stage === 'sample') return 'cart'
  return 'needs'
}

export function visitResumeStage(
  visit: VisitSession,
  localStage?: ResumableVisitStage,
): { key: ResumableVisitStage; label: string; step: number } {
  const key = localStage
    ?? (visit.clientConfirmedAt
      ? 'signature'
      : visit.vehicleCheckedAt
        ? 'cart'
        : visit.preparationConfirmedAt
          ? 'picking'
          : 'needs')
  return { key, ...stageDetails[key] }
}
