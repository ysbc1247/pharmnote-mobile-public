export const BOTTOM_SHEET_DRAG_CAPTURE_HEIGHT = 160

export function shouldStartBottomSheetDrag(
  initialTouchY: number,
  sheetTop: number,
  translationX: number,
  translationY: number,
) {
  return initialTouchY <= sheetTop + BOTTOM_SHEET_DRAG_CAPTURE_HEIGHT
    && translationY > 6
    && Math.abs(translationY) > Math.abs(translationX)
}

export function shouldDismissBottomSheet(translationY: number, velocityY: number) {
  return translationY >= 80 || (translationY >= 24 && velocityY >= 0.8)
}
