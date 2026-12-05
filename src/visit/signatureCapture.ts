import type { SignaturePoint, SignatureStroke } from './signatureDocument'

export type SignatureCaptureState = {
  active: boolean
  strokes: SignatureStroke[]
}

type SignatureSurfaceSize = { width: number; height: number }

export function createSignatureCaptureState(): SignatureCaptureState {
  return { active: false, strokes: [] }
}

export function beginSignatureStroke(
  state: SignatureCaptureState,
  point: SignaturePoint,
  size: SignatureSurfaceSize,
): SignatureCaptureState {
  return {
    active: true,
    strokes: [...state.strokes, [clampPoint(point, size)]],
  }
}

export function appendSignaturePoint(
  state: SignatureCaptureState,
  point: SignaturePoint,
  size: SignatureSurfaceSize,
  minimumDistance = 2,
): SignatureCaptureState {
  if (!state.active || state.strokes.length === 0) return state

  const nextPoint = clampPoint(point, size)
  const currentStroke = state.strokes[state.strokes.length - 1]
  const previousPoint = currentStroke[currentStroke.length - 1]
  if (Math.hypot(previousPoint.x - nextPoint.x, previousPoint.y - nextPoint.y) < minimumDistance) {
    return state
  }

  return {
    active: true,
    strokes: [
      ...state.strokes.slice(0, -1),
      [...currentStroke, nextPoint],
    ],
  }
}

export function endSignatureStroke(state: SignatureCaptureState): SignatureCaptureState {
  return state.active ? { ...state, active: false } : state
}

export function clearSignatureCapture(): SignatureCaptureState {
  return createSignatureCaptureState()
}

function clampPoint(point: SignaturePoint, size: SignatureSurfaceSize): SignaturePoint {
  return {
    x: Math.min(Math.max(size.width, 0), Math.max(0, point.x)),
    y: Math.min(Math.max(size.height, 0), Math.max(0, point.y)),
  }
}
