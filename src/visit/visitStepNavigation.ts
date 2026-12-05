const MIN_HORIZONTAL_DISTANCE = 56
const HORIZONTAL_DOMINANCE_RATIO = 1.35

export function isDeliberateVisitStepSwipe(deltaX: number, deltaY: number) {
  return Math.abs(deltaX) >= MIN_HORIZONTAL_DISTANCE
    && Math.abs(deltaX) > Math.abs(deltaY) * HORIZONTAL_DOMINANCE_RATIO
}

export function visitStepAfterSwipe(
  currentStep: number,
  maxReachableStep: number,
  deltaX: number,
  deltaY: number,
) {
  if (!isDeliberateVisitStepSwipe(deltaX, deltaY)) return currentStep
  const direction = deltaX > 0 ? -1 : 1
  return Math.min(maxReachableStep, Math.max(1, currentStep + direction))
}

export function visitStepAfterProgressPress(currentStep: number, requestedStep: number) {
  return requestedStep >= 1 && requestedStep < currentStep ? requestedStep : currentStep
}
