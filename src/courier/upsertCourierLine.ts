export interface IncrementableCourierLine {
  productVariantId: string
  quantity: number
  increment: number
  availableQuantity?: number | null
}

export function upsertCourierLine<T extends IncrementableCourierLine>(
  lines: T[],
  incoming: T,
  capAtAvailable = false,
): T[] {
  const existingIndex = lines.findIndex((line) => line.productVariantId === incoming.productVariantId)
  if (existingIndex < 0) return [...lines, incoming]

  return lines.map((line, index) => {
    if (index !== existingIndex) return line
    const incremented = line.quantity + line.increment
    return {
      ...line,
      quantity: capAtAvailable
        ? Math.min(line.availableQuantity ?? incremented, incremented)
        : incremented,
    }
  })
}
