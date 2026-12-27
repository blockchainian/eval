import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { colors } from '@/theme';

export default function SearchStackLayout() {
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    let needsInitialState = true;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', enabled => {
      needsInitialState = false;
      setReduceMotion(enabled);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      if (needsInitialState) {
        setReduceMotion(enabled);
      }
    });

    return () => {
      needsInitialState = false;
      subscription.remove();
    };
  }, []);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: reduceMotion ? 'none' : 'default',
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
