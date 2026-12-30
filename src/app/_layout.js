import { useEffect } from 'react';
import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts, Geist_300Light, Geist_400Regular, Geist_500Medium } from '@expo-google-fonts/geist';
import { GeistMono_400Regular } from '@expo-google-fonts/geist-mono';

SplashScreen.preventAutoHideAsync();

export default function Layout() {
  const [loaded, error] = useFonts({ Geist_300Light, Geist_400Regular, Geist_500Medium, GeistMono_400Regular });
  useEffect(() => { if (loaded || error) SplashScreen.hideAsync(); }, [loaded, error]);
  // A font failure falls back to the system font rather than a stuck splash.
  if (!loaded && !error) return null;
  return <GestureHandlerRootView style={{ flex: 1 }}><StatusBar style="dark" /><Slot /></GestureHandlerRootView>;
}
