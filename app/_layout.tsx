import { router, Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { resumeAgendaIntent } from '@/services/agenda-intent';
import Toast from 'react-native-toast-message';
import { AppBackground } from '../src/components/ui/AppBackground';
import { BrandStartupScreen } from '../src/components/ui/BrandStartupScreen';
import { FirstHeart } from '@/components/lumia/FirstHeart';
import { toastConfig } from '../src/components/ui/AppToast';
import { brandFontAssets } from '../src/constants/fonts';
import { useFrameworkReady } from '../hooks/useFrameworkReady';
import { useAuthStore } from '../src/state/auth';
import { AuthService } from '../src/services/auth.service';
import { consumeNotificationHref, markNotificationRoutingReady, peekNotificationHref } from '@/services/notification-intent';
import { usePushNotifications } from '../src/hooks/usePushNotifications';
import { useProductAnalytics } from '../src/hooks/useProductAnalytics';
import { useProximityAlerts } from '../src/hooks/useProximityAlerts';
import { ensureProximityLocationTaskRegistered } from '@/tasks/proximity-location';
import { useProposalsStore } from '@/store/proposalsStore';
import { hydrateDiscoveryCaches } from '@/store/hydrateDiscoveryCache';
import { useTaxonomyStore } from '@/store/taxonomyStore';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { LegalAcceptanceGate } from '@/components/legal/LegalAcceptanceGate';
import { EventShareHost } from '@/components/events/EventShareSheet';
import { stackModalOptions, stackPushOptions } from '@/constants/navigation';
import { HomeStartupContext, useColdStartPresentation } from '@/hooks/useColdStartPresentation';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

ensureProximityLocationTaskRegistered();
void hydrateDiscoveryCaches().finally(() => {
  void useTaxonomyStore.getState().load();
});

function hideNativeSplash() {
  // Prefer the sync hide used by Expo SDK 54; hideAsync is kept for older callers.
  SplashScreen.hide();
  void SplashScreen.hideAsync().catch(() => undefined);
}

export default function RootLayout() {
  useFrameworkReady();
  const [fontsLoaded, fontError] = useFonts(brandFontAssets);
  const fontsReady = fontsLoaded || !!fontError;
  const pathname = usePathname();

  const { setUser, setSession, setProfile, setLoading, initialized, setInitialized } = useAuthStore();
  const userId = useAuthStore((state) => state.user?.id);
  const onboardingCompleted = useAuthStore(
    (state) => state.profile?.onboarding_completed === true,
  );

  const homeLaunch = pathname === '/' && initialized && !!userId && onboardingCompleted;
  const [flightDone, setFlightDone] = useState(false);
  const onSettled = useCallback(() => setFlightDone(true), []);
  const resolvingSession = pathname === '/' && !initialized;
  const coldStart = useColdStartPresentation(flightDone && (resolvingSession || homeLaunch) && !peekNotificationHref());
  const { onLayout: startPresentation } = coldStart;
  const onStartupLayout = useCallback(() => {
    hideNativeSplash();
    startPresentation();
  }, [startPresentation]);
  const presenting = !fontsReady || !coldStart.complete;

  usePushNotifications(userId);
  useProximityAlerts(userId);
  useProductAnalytics();

  useEffect(() => {
    useProposalsStore.getState().bindToUser(userId ?? null);
  }, [userId]);

  useEffect(() => {
    if (!fontsReady) return;
    hideNativeSplash();
  }, [fontsReady]);

  // Android 12+ can show the splash again when the activity resumes. iOS stays on the first hide.
  useEffect(() => {
    if (!fontsReady || Platform.OS !== 'android') return;

    const frame = requestAnimationFrame(hideNativeSplash);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') hideNativeSplash();
    });

    return () => {
      cancelAnimationFrame(frame);
      subscription.remove();
    };
  }, [fontsReady]);

  useEffect(() => {
    let mounted = true;

    if (initialized) return;

    const initializeAuth = async () => {
      if (!mounted) return;
      setLoading(true);

      try {
        const blocked = await AuthService.isAutoRestoreBlocked();
        let currentSession = blocked ? null : await AuthService.getCurrentSession();
        if (!blocked && !currentSession?.access_token) {
          currentSession = await AuthService.restorePersistedSession();
        }
        if (!mounted) return;

        if (currentSession) {
          const currentUser = currentSession.user;
          const currentProfile = await AuthService.getProfileForUser(currentUser);
          if (!mounted) return;

          setSession(currentSession);
          setUser(currentUser);
          setProfile(currentProfile);
        } else {
          if (!mounted) return;
          setSession(null);
          setUser(null);
          setProfile(null);
        }
      } catch (error) {
        console.error('Error initializing auth:', error);
        if (!mounted) return;
        setSession(null);
        setUser(null);
        setProfile(null);
      } finally {
        if (mounted) {
          setLoading(false);
          setInitialized(true);
        }
      }
    };

    initializeAuth();

    const { data: { subscription } } = AuthService.onAuthStateChange((session, profile) => {
      if (!mounted) return;
      const previousUserId = useAuthStore.getState().user?.id;
      setSession(session);
      if (session) {
        if (previousUserId !== session.user.id) {
          setProfile(null);
        }
        setUser(session.user);
        if (profile) {
          setProfile(profile);
        }
      } else {
        setUser(null);
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!fontsReady || !coldStart.complete || !initialized || !userId || !onboardingCompleted) return;
    const frame = requestAnimationFrame(() => {
      markNotificationRoutingReady();
      const href = consumeNotificationHref();
      if (href) router.push(href as never);
      else resumeAgendaIntent();
    });
    return () => cancelAnimationFrame(frame);
  }, [coldStart.complete, fontsReady, initialized, onboardingCompleted, userId]);

  return (
    <GestureHandlerRootView
      style={{ flex: 1 }}
      onLayout={Platform.OS === 'android' ? hideNativeSplash : undefined}
    >
      {fontsReady && (coldStart.complete || (homeLaunch && flightDone)) && (
        <View style={{ flex: 1 }} pointerEvents={presenting ? 'none' : 'auto'}
          accessibilityElementsHidden={presenting}
          importantForAccessibility={presenting ? 'no-hide-descendants' : 'auto'}>
          <HomeStartupContext.Provider value={presenting ? coldStart.reportHomeReady : null}>
            <AppStack visible={!presenting} />
          </HomeStartupContext.Provider>
        </View>
      )}
      {presenting && (
        <Animated.View style={StyleSheet.absoluteFill} exiting={FadeOut.duration(180)}>
          <BrandStartupScreen coldStart fontsReady={fontsReady}
            onLayout={onStartupLayout} onSettled={onSettled} />
        </Animated.View>
      )}
    </GestureHandlerRootView>
  );
}

function AppStack({ visible }: { visible: boolean }) {
  return (
    <BottomSheetModalProvider>
      <AppBackground />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: 'transparent' },
          animation: stackPushOptions.animation,
          animationDuration: stackPushOptions.animationDuration,
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="auth" />
        <Stack.Screen name="events" />
        <Stack.Screen
          name="map-event/[id]"
          options={{
            presentation: 'transparentModal',
            animation: 'none',
            gestureEnabled: false,
            contentStyle: { backgroundColor: 'transparent' },
          }}
        />
        <Stack.Screen name="bug-report" />
        <Stack.Screen name="contact" />
        <Stack.Screen
          name="agenda"
          options={{
            ...stackModalOptions,
            contentStyle: { backgroundColor: 'transparent' },
          }}
        />
        <Stack.Screen name="messages" />
        <Stack.Screen
          name="notifications"
          options={{
            ...stackModalOptions,
            contentStyle: { backgroundColor: 'transparent' },
          }}
        />
        <Stack.Screen name="+not-found" />
      </Stack>
      {visible && <LegalAcceptanceGate />}
      <EventShareHost />
      <FirstHeart />
      <StatusBar style="dark" />
      <Toast config={toastConfig} />
    </BottomSheetModalProvider>
  );
}
