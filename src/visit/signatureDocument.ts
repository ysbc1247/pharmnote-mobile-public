export type SignaturePoint = { x: number; y: number }
export type SignatureStroke = SignaturePoint[]

export function createSignatureDocument(
  strokes: SignatureStroke[],
  size: { width: number; height: number },
  capturedAt = new Date().toISOString(),
) {
  if (size.width <= 0 || size.height <= 0) {
    throw new Error('서명 영역 크기가 올바르지 않습니다.')
  }
  return JSON.stringify({
    version: 1,
    coordinateSpace: 'normalized',
    capturedAt,
    strokes: strokes.map((stroke) => stroke.map((point) => ({
      x: normalize(point.x / size.width),
      y: normalize(point.y / size.height),
    }))),
  })
}

function normalize(value: number) {
  return Math.min(1, Math.max(0, Math.round(value * 10000) / 10000))
}
