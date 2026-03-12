import { ReactNode } from "react";
import { StyleSheet } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

// Types
type SwipeableCardProps = {
  children: ReactNode;
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
};

const SWIPE_THRESHOLD = 120;

const SPRING_CONFIG = {
  damping: 20,
  stiffness: 200,
  mass: 0.8,
};

// SwipeableCard component
export default function SwipeableCard({
  children,
  onSwipeLeft,
  onSwipeRight,
}: SwipeableCardProps) {
  // Shared value tracking horizontal offset on the UI thread
  const translateX = useSharedValue(0);

  // Gesture handler logic
  const panGesture = Gesture.Pan()
    // Follow finger in real time
    .onUpdate((event) => {
      translateX.value = event.translationX;
    })
    // Decide outcome when finger lifts
    .onEnd((event) => {
      if (event.translationX > SWIPE_THRESHOLD) {
        // Swipe right — call callback via runOnJS (JS thread), then spring back
        runOnJS(onSwipeRight)();
        translateX.value = withSpring(0, SPRING_CONFIG);
      } else if (event.translationX < -SWIPE_THRESHOLD) {
        // Swipe left — call callback via runOnJS (JS thread), then spring back
        runOnJS(onSwipeLeft)();
        translateX.value = withSpring(0, SPRING_CONFIG);
      } else {
        // Threshold not reached — spring back to center
        translateX.value = withSpring(0, SPRING_CONFIG);
      }
    });

  // Animated styles — runs entirely on the UI thread
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View style={[styles.card, animatedStyle]}>
        {children}
      </Animated.View>
    </GestureDetector>
  );
}

// Styles using StyleSheet.create
const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
    overflow: "hidden",
  },
});
