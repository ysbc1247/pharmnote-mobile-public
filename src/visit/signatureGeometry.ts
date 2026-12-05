import type { SignatureStroke } from './signatureDocument'

export type SignatureSegment = {
  angle: string
  left: number
  top: number
  width: number
}

export type SignatureJoint = {
  left: number
  size: number
  top: number
}

export function createSignatureSegments(strokes: SignatureStroke[], strokeWidth = 3): SignatureSegment[][] {
  return strokes.map((stroke) => stroke.slice(1).flatMap((point, index) => {
    const previous = stroke[index]
    const deltaX = point.x - previous.x
    const deltaY = point.y - previous.y
    const distance = Math.hypot(deltaX, deltaY)
    if (distance < 0.5) return []

    // Rotated native Views are anti-aliased independently. Extending each
    // segment beneath its endpoints prevents subpixel seams between samples.
    const width = distance + strokeWidth

    return [{
      angle: `${Math.atan2(deltaY, deltaX)}rad`,
      left: (previous.x + point.x - width) / 2,
      top: (previous.y + point.y - strokeWidth) / 2,
      width,
    }]
  }))
}

export function createSignatureJoints(strokes: SignatureStroke[], strokeWidth = 3): SignatureJoint[][] {
  return strokes.map((stroke) => stroke.map((point) => ({
    left: point.x - strokeWidth / 2,
    size: strokeWidth,
    top: point.y - strokeWidth / 2,
  })))
}
