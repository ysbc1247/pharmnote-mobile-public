import { type ReactNode, useCallback, useEffect, useMemo, useRef } from 'react'
import { Animated, type DimensionValue, KeyboardAvoidingView, type LayoutChangeEvent, Modal, PanResponder, Platform, Pressable, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { colors, radii } from '../theme'
import { shouldDismissBottomSheet, shouldStartBottomSheetDrag } from './bottomSheetGesture'

export function BottomSheet({
  children,
  expanded = false,
  height,
  keyboardAvoiding = false,
  onClose,
  visible,
}: {
  children: ReactNode
  expanded?: boolean
  height?: DimensionValue
  keyboardAvoiding?: boolean
  onClose: () => void
  visible: boolean
}) {
  const qaWidth = __DEV__ && process.env.EXPO_PUBLIC_QA_REQUEST_RECORDER === '1'
    ? require('../../scripts/qa-native-viewport').useQaViewportWidth() as number | null
    : null
  const translateY = useRef(new Animated.Value(0)).current
  const dismissing = useRef(false)
  const sheetTop = useRef(0)

  useEffect(() => {
    if (!visible) return
    dismissing.current = false
    translateY.setValue(0)
  }, [translateY, visible])

  const restorePosition = useCallback(() => {
    Animated.spring(translateY, {
      bounciness: 0,
      speed: 22,
      toValue: 0,
      useNativeDriver: true,
    }).start()
  }, [translateY])

  const dismissFromDrag = useCallback(() => {
    if (dismissing.current) return
    dismissing.current = true
    Animated.timing(translateY, {
      duration: 180,
      toValue: 700,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onClose()
      else dismissing.current = false
    })
  }, [onClose, translateY])

  const dragResponder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => shouldStartBottomSheetDrag(gesture.y0, sheetTop.current, gesture.dx, gesture.dy),
    onMoveShouldSetPanResponderCapture: (_, gesture) => shouldStartBottomSheetDrag(gesture.y0, sheetTop.current, gesture.dx, gesture.dy),
    onPanResponderGrant: () => translateY.stopAnimation(),
    onPanResponderMove: (_, gesture) => translateY.setValue(Math.max(0, gesture.dy)),
    onPanResponderRelease: (_, gesture) => {
      if (shouldDismissBottomSheet(gesture.dy, gesture.vy)) dismissFromDrag()
      else restorePosition()
    },
    onPanResponderTerminate: restorePosition,
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
  }), [dismissFromDrag, restorePosition, translateY])

  const recordSheetTop = useCallback((event: LayoutChangeEvent) => {
    sheetTop.current = event.nativeEvent.layout.y
  }, [])

  // Authored insets remain on <View style={styles.content}>; expanded only adds flex sizing.
  return (
    <Modal animationType="slide" onRequestClose={onClose} transparent visible={visible}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} enabled={keyboardAvoiding} style={styles.root}>
        <Pressable accessibilityLabel="배경을 눌러 닫기" accessibilityRole="button" onPress={onClose} style={styles.backdrop} />
        <Animated.View onLayout={recordSheetTop} style={[
          styles.sheet,
          qaWidth != null && { width: qaWidth, maxWidth: '100%', alignSelf: 'center' },
          expanded && styles.sheetExpanded,
          height != null && { height, maxHeight: height },
          { transform: [{ translateY }] },
        ]} {...dragResponder.panHandlers}>
          <SafeAreaView edges={['bottom']} style={[styles.safeArea, expanded && styles.safeAreaExpanded]}>
          <View style={[styles.content, expanded && styles.contentExpanded]}>
            <View
              accessibilityActions={[{ name: 'dismiss', label: '닫기' }]}
              accessibilityLabel="아래로 끌어 닫기"
              accessibilityRole="adjustable"
              onAccessibilityAction={(event) => {
                if (event.nativeEvent.actionName === 'dismiss') onClose()
              }}
              style={styles.handleTouchArea}
            >
              <View style={styles.handle} />
            </View>
            {children}
          </View>
          </SafeAreaView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject },
  content: { flexShrink: 1, minWidth: 0, paddingBottom: 22, paddingHorizontal: 18, paddingTop: 16, width: '100%' },
  contentExpanded: { flex: 1, minHeight: 0 },
  handle: { backgroundColor: '#C9D1D7', borderRadius: 2, height: 4, width: 38 },
  handleTouchArea: { alignItems: 'center', height: 30, justifyContent: 'flex-start', marginBottom: 0, marginTop: -6, paddingTop: 6 },
  root: { backgroundColor: 'rgba(15, 25, 33, 0.38)', flex: 1, justifyContent: 'flex-end' },
  sheet: {
    alignSelf: 'stretch',
    backgroundColor: colors.paper,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    maxHeight: '90%',
    overflow: 'hidden',
    shadowColor: '#0F1417',
    shadowOffset: { height: -8, width: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 30,
  },
  safeArea: { flexShrink: 1, minHeight: 0 },
  safeAreaExpanded: { flex: 1 },
  sheetExpanded: { height: '90%' },
})
