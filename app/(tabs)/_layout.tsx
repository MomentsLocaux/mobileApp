import { Tabs, Redirect, usePathname, useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { ModeSwitch } from '@/components/identity/ModeSwitch';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Pressable, Text, ScrollView, Platform } from 'react-native';
import { BrandIcon, UserAvatar } from '@/components/ui';
import { BrandStartupScreen } from '@/components/ui/BrandStartupScreen';
import type { BrandIconName } from '@/components/ui/BrandIcon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { colors } from '../../src/constants/theme';
import { Motion } from '@/constants/motion';
import { haptics } from '@/utils/haptics';
import { features } from '@/config/features';
import { useEventPublishSurfaces } from '@/hooks/useEventPublishSurfaces';
import { EventContributeSheet } from '@/components/events/EventContributeSheet';
import { ContributionFab } from '@/components/events/ContributionFab';
import {
  getContributionFabAccessibilityLabel,
  shouldShowContributionFab,
} from '@/utils/contribution-fab';
import { useCreateEventStore } from '@/hooks/useCreateEventStore';
import { PremiumAvatarFrame } from '@/components/premium/PremiumAvatarFrame';
import { HomeReturnContext, useHomeReturnFade } from '@/components/navigation/useHomeReturnFade';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useAuth } from '../../src/hooks';
import { signOutModeForChoice } from '@/constants/sign-out-choice';
import { promptSignOutChoice } from '@/utils/prompt-sign-out-choice';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { GuestGateModal } from '@/components/auth/GuestGateModal';
import { NotificationsService } from '@/services/notifications.service';
import { prefetchMySuggestionHistory } from '@/services/suggestion-history.service';
import { useAccountIdentity } from '@/hooks/useAccountIdentity';
import { LumiaTourOverlay } from '@/components/lumia/LumiaTourOverlay';
import { useLumiaTour } from '@/hooks/useLumiaTour';
import {
  isLumiaTourTabTarget,
  LUMIA_TOUR_TARGET_RADIUS,
  type LumiaTourStep,
  type LumiaTourTargetId,
} from '@/constants/lumiaTour';
import { useLumiaTourStore } from '@/store/lumiaTourStore';
import {
  MapAwareTabBar,
  MapTabBarMotionProvider,
  TAB_BAR_ICONS_HEIGHT,
} from '@/components/navigation/MapAwareTabBar';

export default function TabsLayout() {
  const reduceMotion = useReduceMotion(true);
  const homeFade = useHomeReturnFade(reduceMotion);
  const { isLoading, isAuthenticated, profile, user, session, signOut, fullSignOut } = useAuth();
  const authUserId = profile?.id || user?.id || session?.user?.id || null;
  const { accent, showModeSwitch, activeMode, setActiveMode, savingMode, accountKind } =
    useAccountIdentity();
  const publishSurfaces = useEventPublishSurfaces();
  const isProfessionnelAccount = accountKind === 'professionnel';
  const appVersion = Constants.expoConfig?.version || '1.0.0';
  const router = useRouter();
  const pathname = usePathname();
  const onSettings = pathname === '/settings' || pathname.startsWith('/settings/');
  const insets = useSafeAreaInsets();
  const tabBarBottomPad = Math.max(insets.bottom, 8);
  const tabBarHeight = TAB_BAR_ICONS_HEIGHT + tabBarBottomPad;
  const tabBarStyleBase = {
    backgroundColor: colors.brand.page,
    borderTopColor: accent.accentBorder,
    height: tabBarHeight,
    paddingBottom: tabBarBottomPad,
    paddingTop: 8,
  } as const;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [contributeOpen, setContributeOpen] = useState(false);
  const [guestGate, setGuestGate] = useState({ visible: false, title: '' });
  const resetCreateStore = useCreateEventStore((s) => s.reset);
  const setSubmissionSource = useCreateEventStore((s) => s.setSubmissionSource);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const drawerProgress = useSharedValue(0);
  useTaxonomy();
  const isGuest = !isAuthenticated;
  const showContributionFab = shouldShowContributionFab({
    canContribute: publishSurfaces.showCenterTabAction,
    isAuthenticated: !isGuest,
  });
  const contributionFabLabel = getContributionFabAccessibilityLabel({
    canContribute: publishSurfaces.showCenterTabAction,
    canReportBug: !isGuest,
  });
  const { visible: lumiaTourVisible, steps: lumiaTourSteps, dismiss: dismissLumiaTour } = useLumiaTour();
  const setTourTarget = useLumiaTourStore((s) => s.setTarget);
  const bumpTourMeasure = useLumiaTourStore((s) => s.bumpMeasure);
  const activeTourTarget = useLumiaTourStore((s) => s.activeTargetId);
  const targetRefs = useRef<Partial<Record<LumiaTourTargetId, View | null>>>({});

  const setTargetRef = useCallback(
    (id: LumiaTourTargetId) => (node: View | null) => {
      targetRefs.current[id] = node;
    },
    [],
  );

  const measureTourTargets = useCallback(() => {
    (Object.keys(targetRefs.current) as LumiaTourTargetId[]).forEach((id) => {
      const node = targetRefs.current[id];
      if (!node) return;
      node.measureInWindow((x, y, width, height) => {
        if (width <= 0 || height <= 0) return;
        const radius = Math.min(LUMIA_TOUR_TARGET_RADIUS[id], width / 2, height / 2);
        setTourTarget(id, { x, y, width, height, radius });
      });
    });
  }, [setTourTarget]);

  const handleLumiaTourStep = useCallback(
    (step: LumiaTourStep) => {
      if (step.href) {
        router.navigate(step.href as any);
      }
      requestAnimationFrame(() => {
        measureTourTargets();
        bumpTourMeasure();
        setTimeout(() => {
          measureTourTargets();
          bumpTourMeasure();
        }, 280);
      });
    },
    [router, measureTourTargets, bumpTourMeasure],
  );

  useEffect(() => {
    if (!lumiaTourVisible) return;
    const frame = requestAnimationFrame(() => {
      measureTourTargets();
      setTimeout(measureTourTargets, 280);
    });
    return () => cancelAnimationFrame(frame);
  }, [lumiaTourVisible, lumiaTourSteps, measureTourTargets]);

  const openGuestGate = (title: string) => setGuestGate({ visible: true, title });
  const closeGuestGate = () => setGuestGate({ visible: false, title: '' });

  const loadUnreadNotifications = useCallback(async () => {
    if (!authUserId) {
      setUnreadNotifications(0);
      return;
    }
    try {
      const count = await NotificationsService.getUnreadCount();
      setUnreadNotifications(count);
      void NotificationsService.prefetchInboxIfStale(authUserId);
    } catch {
      setUnreadNotifications(0);
    }
  }, [authUserId]);

  useEffect(() => {
    loadUnreadNotifications();
  }, [loadUnreadNotifications]);

  useEffect(() => {
    if (!authUserId) return;
    return NotificationsService.subscribeToMyNotifications(authUserId, () => {
      NotificationsService.invalidateInboxCache();
      loadUnreadNotifications();
    });
  }, [authUserId, loadUnreadNotifications]);

  useEffect(() => {
    return NotificationsService.subscribeToLocalChanges(() => {
      loadUnreadNotifications();
    });
  }, [loadUnreadNotifications]);

  useEffect(() => {
    if (!drawerOpen || !profile?.id || isGuest) return;
    prefetchMySuggestionHistory(profile.id);
  }, [drawerOpen, profile?.id, isGuest]);

  const toggleDrawer = (open: boolean) => {
    setDrawerOpen(open);
    drawerProgress.value = withSpring(open ? 1 : 0, Motion.spring.sheet);
    if (open) haptics.selection();
  };

  const drawerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(drawerProgress.value, [0, 1], [400, 0]) }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: drawerProgress.value,
  }));

  const renderTabIconSlot = (
    focused: boolean,
    content: React.ReactNode,
    targetId?: LumiaTourTargetId,
  ) => {
    const androidTour = Platform.OS === 'android' && isLumiaTourTabTarget(activeTourTarget);
    const highlighted = androidTour && targetId === activeTourTarget;
    return (
      <View
        ref={targetId ? setTargetRef(targetId) : undefined}
        collapsable={false}
        onLayout={targetId ? measureTourTargets : undefined}
        style={[
          styles.tabIconSlot,
          focused && { backgroundColor: accent.accentMuted },
          highlighted && styles.tabIconSlotTour,
          androidTour && !highlighted && styles.tabIconSlotTourDimmed,
        ]}
      >
        {content}
      </View>
    );
  };

  const renderProtectedTabButton = (
    props: any,
    gateTitle: string,
    onAllowed?: () => void,
  ) => {
    const {
      style,
      onPress,
      onLongPress,
      children,
      accessibilityState,
      accessibilityLabel,
      testID,
    } = props;

    return (
      <TouchableOpacity
        style={[style, isGuest && styles.tabDisabled]}
        accessibilityState={accessibilityState}
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        onLongPress={onLongPress || undefined}
        onPress={() => {
          haptics.selection();
          if (isGuest) {
            openGuestGate(gateTitle);
            return;
          }
          if (onAllowed) {
            onAllowed();
            return;
          }
          onPress?.();
        }}
      >
        {children}
      </TouchableOpacity>
    );
  };

  if (isLoading) {
    return <BrandStartupScreen />;
  }

  if (profile && !profile.onboarding_completed && isAuthenticated) {
    return <Redirect href="/onboarding" />;
  }

  return (
    <MapTabBarMotionProvider>
      <HomeReturnContext.Provider value={homeFade.returnHome}>
      <Tabs
        initialRouteName="index"
        tabBar={(props) => (
          <MapAwareTabBar {...props} containerHeight={tabBarHeight} />
        )}
        screenOptions={{
          headerShown: false,
          animation: reduceMotion ? 'none' : 'shift',
          transitionSpec: reduceMotion ? undefined : { animation: 'timing', config: { duration: 180 } },
          tabBarActiveTintColor: accent.accent,
          tabBarInactiveTintColor: colors.brand.textSecondary,
          tabBarShowLabel: false,
          sceneStyle: { backgroundColor: 'transparent' },
          tabBarStyle: tabBarStyleBase,
          tabBarItemStyle: {
            flex: 1,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          listeners={({ navigation }) => ({
            tabPress: (event) => {
              const state = navigation.getState();
              if (reduceMotion || state.routes[state.index]?.name !== 'map' || event.defaultPrevented) return;
              event.preventDefault();
              homeFade.returnHome(navigation);
            },
            transitionEnd: homeFade.reveal,
          })}
          options={{
            title: 'Accueil',
            tabBarIcon: ({ focused, size }) => renderTabIconSlot(focused, <BrandIcon name="home" size={size} active={focused} color={colors.brand.ink} />, 'home'),
          }}
        />
        <Tabs.Screen
          name="proposals"
          options={
            isProfessionnelAccount
              ? { href: null }
              : {
                  title: 'Propositions',
                  tabBarIcon: ({ focused, size }) =>
                    renderTabIconSlot(
                      focused,
                      <BrandIcon
                        name="proposals"
                        size={size}
                      />,
                      'proposals',
                    ),
                  tabBarButton: (props) => renderProtectedTabButton(props, 'Créer vos propositions'),
                }
          }
        />
        <Tabs.Screen
          name="map"
          options={{
            title: 'Recherche',
            tabBarIcon: ({ focused, size }) =>
              renderTabIconSlot(
                focused,
                <BrandIcon name="search" size={size} active={focused} color={colors.brand.ink} />,
                'map',
              ),
            tabBarStyle: {
              ...tabBarStyleBase,
              position: 'absolute',
              borderTopWidth: 0,
              borderTopColor: 'transparent',
              elevation: 0,
              shadowOpacity: 0,
            },
          }}
        />
        <Tabs.Screen
          name="create"
          options={{ href: null }}
        />
        <Tabs.Screen
          name="favorites"
          options={
            isProfessionnelAccount
              ? { href: null }
              : {
                  title: 'Agenda',
                  tabBarIcon: ({ focused, size }) =>
                    renderTabIconSlot(
                      focused,
                      <BrandIcon
                        name="calendar"
                        size={size}
                        active={focused && !isGuest}
                        color={isGuest ? colors.brand.textSecondary : colors.brand.ink}
                      />,
                      'favorites',
                    ),
                  tabBarButton: (props) => renderProtectedTabButton(props, 'Accéder à votre agenda'),
                }
          }
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profil',
            tabBarIcon: ({ focused, size }) =>
              renderTabIconSlot(
                focused,
                <View style={styles.profileTabIconWrap}>
                  {profile?.avatar_url ? (
                    <PremiumAvatarFrame isPremium={false} size={26} showBadge={false}>
                      <UserAvatar
                        uri={profile.avatar_url}
                        name={profile.display_name}
                        size={26}
                        style={focused ? styles.tabAvatarActive : undefined}
                      />
                    </PremiumAvatarFrame>
                  ) : (
                    <BrandIcon
                      name="user"
                      size={size}
                      active={focused && !isGuest}
                      color={isGuest ? colors.brand.textSecondary : colors.brand.ink}
                    />
                  )}
                  {unreadNotifications > 0 ? (
                    <View style={styles.profileTabBadge}>
                      <Text style={styles.profileTabBadgeText}>
                        {unreadNotifications > 99 ? '99+' : unreadNotifications}
                      </Text>
                    </View>
                  ) : null}
                </View>,
                'menu',
              ),
            tabBarButton: (props) =>
              renderProtectedTabButton(props, 'Accéder à votre profil', () => toggleDrawer(true)),
          }}
        />
        {/* Routes masquées du tab bar mais toujours accessibles */}
        <Tabs.Screen name="community" options={{ href: null }} />
        <Tabs.Screen name="notifications" options={{ href: null }} />
        <Tabs.Screen
          name="settings"
          options={{
            href: null,
            tabBarStyle: {
              ...tabBarStyleBase,
              position: 'absolute',
            },
          }}
        />
      </Tabs>
      </HomeReturnContext.Provider>

      {drawerOpen ? (
        <Animated.View style={[styles.backdrop, backdropStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => toggleDrawer(false)} />
        </Animated.View>
      ) : null}
      <Animated.View pointerEvents={drawerOpen ? 'auto' : 'none'} style={[styles.drawer, drawerStyle]}>
        {/* User Header Section */}
        <View style={styles.drawerHeader}>
          <View style={styles.drawerUserRow}>
            <TouchableOpacity
              style={styles.avatarContainer}
              activeOpacity={0.85}
              onPress={() => {
                toggleDrawer(false);
                router.push('/(tabs)/profile' as any);
              }}
            >
              <PremiumAvatarFrame isPremium={false} size={56}>
                <UserAvatar uri={profile?.avatar_url} name={profile?.display_name} size={56} />
              </PremiumAvatarFrame>
            </TouchableOpacity>
            <View style={styles.drawerIdentity}>
              <Text style={styles.drawerName}>{profile?.display_name || 'Profil'}</Text>
              <Text style={styles.drawerEmail}>{profile?.email || 'Compte connecté'}</Text>
            </View>
          </View>
          {showModeSwitch ? (
            <View style={styles.drawerModeSwitch}>
              <ModeSwitch
                mode={activeMode}
                loading={savingMode}
                onChange={(mode) => {
                  void setActiveMode(mode);
                }}
              />
            </View>
          ) : null}
        </View>

        {/* Scrollable Menu Content */}
        <ScrollView style={styles.drawerScroll} contentContainerStyle={styles.drawerScrollContent} showsVerticalScrollIndicator={false}>
          {/* Section: Découverte */}
          <View style={styles.drawerSection}>
            <Text style={styles.sectionTitle}>DÉCOUVERTE</Text>
            {publishSurfaces.showCenterTabAction ? (
              <DrawerLink
                icon="plus"
                label="Ajouter une suggestion"
                onPress={() => {
                  toggleDrawer(false);
                  if (isGuest) {
                    openGuestGate('Ajouter une suggestion');
                    return;
                  }
                  if (publishSurfaces.canOrganize && !publishSurfaces.eventSuggest) {
                    resetCreateStore();
                    setSubmissionSource('organizer_create');
                    router.push(publishSurfaces.routes.eventFormStepper as any);
                    return;
                  }
                  setContributeOpen(true);
                }}
              />
            ) : null}
            <DrawerLink
              icon="user"
              label="Mon profil"
              active
              onPress={() => {
                toggleDrawer(false);
                router.push('/(tabs)/profile' as any);
              }}
            />
            {features.socialPeers && (
              <DrawerLink
                icon="mail"
                label="Messages"
                onPress={() => {
                  toggleDrawer(false);
                  router.push('/messages' as any);
                }}
              />
            )}
            {features.socialPeers && (
              <DrawerLink
                icon="users"
                label="Membres"
                onPress={() => {
                  toggleDrawer(false);
                  router.push('/(tabs)/community' as any);
                }}
              />
            )}
            {features.socialPeers && profile?.id ? (
              <DrawerLink
                icon="users"
                label="Ma communauté"
                onPress={() => {
                  toggleDrawer(false);
                  router.push(`/community/follows?userId=${profile.id}&tab=followers` as any);
                }}
              />
            ) : null}
          </View>

          {/* Section: Compte */}
          <View style={styles.drawerSection}>
            <Text style={styles.sectionTitle}>COMPTE</Text>
            <DrawerLink
              icon="settings"
              label="Paramètres"
              onPress={() => {
                toggleDrawer(false);
                router.push('/settings' as any);
              }}
            />
            <DrawerLink
              icon="bell"
              label="Notifications"
              badgeCount={unreadNotifications}
              onPress={() => {
                toggleDrawer(false);
                router.push('/notifications' as any);
              }}
            />
          </View>

          {/* Section: Activité */}
          <View style={styles.drawerSection}>
            <Text style={styles.sectionTitle}>ACTIVITÉ</Text>
            {!isProfessionnelAccount ? (
              <DrawerLink
                icon="calendar"
                label="Mon agenda"
                onPress={() => {
                  toggleDrawer(false);
                  router.push('/(tabs)/favorites' as any);
                }}
              />
            ) : null}
            {!isProfessionnelAccount ? <DrawerLink icon="proposals" label="Mes propositions" onPress={() => {
              toggleDrawer(false);
              if (isGuest) { openGuestGate('Créer vos propositions'); return; }
              router.push('/(tabs)/proposals' as any);
            }} /> : null}
            {publishSurfaces.showMySuggestions ? (
              <DrawerLink
                icon="bulb"
                label="Mes suggestions"
                onPress={() => {
                  toggleDrawer(false);
                  router.push(publishSurfaces.routes.mySuggestions as any);
                }}
              />
            ) : null}
            {publishSurfaces.showMyEvents ? (
              <DrawerLink
                icon="pin"
                label="Mes événements"
                onPress={() => {
                  toggleDrawer(false);
                  router.push(publishSurfaces.routes.myEvents as any);
                }}
              />
            ) : null}
          </View>

          {!isGuest ? (
            <View style={styles.drawerSection}>
              <Text style={styles.sectionTitle}>ASSISTANCE</Text>
              <DrawerLink
                icon="bug"
                label="Reporter un bug"
                iconColor={colors.error[400]}
                onPress={() => {
                  toggleDrawer(false);
                  router.push('/bug-report' as any);
                }}
              />
              <DrawerLink
                icon="mail"
                label="Contact"
                onPress={() => {
                  toggleDrawer(false);
                  router.push('/contact' as any);
                }}
              />
            </View>
          ) : null}
        </ScrollView>

        {/* Footer / Logout */}
        <View style={styles.drawerFooter}>
          {!isGuest ? (
            <TouchableOpacity
              style={styles.logoutButton}
              accessibilityRole="button"
              accessibilityLabel="Déconnexion"
              accessibilityHint="Choisir de garder ou d’oublier cet appareil. Le compte n’est pas supprimé."
              onPress={() => {
                promptSignOutChoice((choice) => {
                  void (async () => {
                    const ok =
                      signOutModeForChoice(choice) === 'full'
                        ? await fullSignOut()
                        : await signOut();
                    if (!ok) return;
                    toggleDrawer(false);
                    router.replace('/auth/login' as any);
                  })();
                });
              }}
            >
              <BrandIcon name="logout" size={20} color={colors.neutral[400]} />
              <Text style={styles.logoutText}>Déconnexion</Text>
            </TouchableOpacity>
          ) : null}
          <Text style={styles.versionText}>Version {appVersion} • Moments Locaux</Text>
        </View>
      </Animated.View>

      {showContributionFab && !onSettings ? (
        <View
          pointerEvents={drawerOpen || lumiaTourVisible ? 'none' : 'box-none'}
          style={styles.fabLayer}
        >
          <ContributionFab
            defaultSide={pathname === '/map' ? 'left' : 'right'}
            tabBarHeight={tabBarHeight}
            hidden={drawerOpen || lumiaTourVisible}
            color={accent.accent}
            accessibilityLabel={isGuest ? 'Créer un compte pour participer' : contributionFabLabel}
            onPress={() => {
              haptics.selection();
              if (isGuest) {
                openGuestGate('Participer à Moments Locaux');
                return;
              }
              setContributeOpen(true);
            }}
          />
        </View>
      ) : null}

      <EventContributeSheet
        visible={contributeOpen}
        onClose={() => setContributeOpen(false)}
        isGuest={isGuest}
        showBugReport={!isGuest}
        onRequireAuth={(title) => openGuestGate(title)}
      />
      <GuestGateModal
        visible={guestGate.visible}
        title={guestGate.title}
        onClose={closeGuestGate}
        onSignUp={() => {
          closeGuestGate();
          router.push('/auth/register' as any);
        }}
        onSignIn={() => {
          closeGuestGate();
          router.push('/auth/login' as any);
        }}
      />
      <LumiaTourOverlay
        visible={lumiaTourVisible}
        steps={lumiaTourSteps}
        tabBarHeight={tabBarHeight}
        onDismiss={dismissLumiaTour}
        onStepChange={handleLumiaTourStep}
      />
      {!reduceMotion && homeFade.overlay}
    </MapTabBarMotionProvider>
  );
}

const DrawerLink = ({
  icon,
  label,
  onPress,
  active,
  badgeCount,
  iconColor,
  premium,
}: {
  icon: BrandIconName;
  label: string;
  onPress: () => void;
  active?: boolean;
  badgeCount?: number;
  iconColor?: string;
  premium?: boolean;
}) => (
  <TouchableOpacity
    style={[
      styles.linkRow,
      active && styles.linkRowActive,
      premium && styles.linkRowPremium,
    ]}
    onPress={onPress}
    activeOpacity={0.7}
    accessibilityRole="button"
    accessibilityLabel={
      typeof badgeCount === 'number' && badgeCount > 0
        ? `${label}, ${badgeCount} notification${badgeCount > 1 ? 's' : ''}`
        : label
    }
    accessibilityState={{ selected: !!active }}
  >
    <BrandIcon
      name={icon}
      size={22}
      active={Boolean(active)}
      color={iconColor || (active ? colors.brand.ink : colors.brand.textSecondary)}
    />
    <View style={styles.linkLabelWrapper}>
      <Text style={[styles.linkLabel, active && styles.linkLabelActive, premium && styles.linkLabelPremium]}>
        {label}
      </Text>
    </View>
    {typeof badgeCount === 'number' && badgeCount > 0 ? (
      <View style={styles.linkBadge}>
        <Text style={styles.linkBadgeText}>{badgeCount > 99 ? '99+' : badgeCount}</Text>
      </View>
    ) : null}
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.brand.page,
  },
  tabAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  tabAvatarActive: {
    borderWidth: 2,
    borderColor: colors.brand.secondary,
  },
  tabIconSlot: {
    minWidth: 48,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  tabIconSlotTour: {
    backgroundColor: colors.brand.surfaceMuted,
    borderWidth: 2,
    borderColor: colors.brand.secondary,
  },
  tabIconSlotTourDimmed: {
    opacity: 0.4,
  },
  tabIconSlotActive: {
    backgroundColor: 'rgba(124, 181, 24, 0.18)',
  },
  profileTabIconWrap: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileTabBadge: {
    position: 'absolute',
    top: -5,
    right: -9,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand.error,
    borderWidth: 2,
    borderColor: colors.brand.primary,
  },
  profileTabBadgeText: {
    fontSize: 9,
    color: '#fff',
    fontWeight: '700',
    lineHeight: 10,
  },
  backdrop: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'rgba(0,0,0,0.3)',
    // Above the fixed tab bar (zIndex 100) so the open menu, including logout, stays tappable.
    zIndex: 110,
    elevation: 110,
  },
  drawer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: '78%',
    backgroundColor: colors.brand.page,
    padding: 0,
    borderTopLeftRadius: 0,
    borderBottomLeftRadius: 0,
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(26, 51, 41, 0.08)',
    zIndex: 120,
    elevation: 120,
  },

  drawerHeader: {
    paddingTop: 60, // Safe area
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  drawerAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  drawerAvatarPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.brand.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerIdentity: {
    flex: 1,
    justifyContent: 'center',
  },
  drawerName: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.brand.text,
    marginBottom: 2,
  },
  drawerEmail: {
    fontSize: 13,
    color: colors.brand.textSecondary,
  },
  drawerModeSwitch: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(26, 51, 41, 0.1)',
  },
  drawerPremiumPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 4,
    marginBottom: 2,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: colors.brand.premiumLight,
    borderWidth: 1,
    borderColor: colors.brand.premiumBorder,
  },
  drawerHabituePill: {
    backgroundColor: '#6EE7B7',
    borderColor: 'rgba(16,185,129,0.55)',
  },
  drawerPremiumText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.brand.primary,
    letterSpacing: 0.3,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 2,
    marginHorizontal: 16,
  },
  linkLabelWrapper: {
    flex: 1,
    marginLeft: 14,
  },
  linkLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.brand.textSecondary,
  },
  linkBadge: {
    backgroundColor: colors.brand.secondary,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkBadgeText: {
    color: colors.brand.onAccent,
    fontSize: 11,
    fontWeight: 'bold',
  },
  drawerUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatarContainer: {
    position: 'relative',
  },
  avatarBorder: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: '#7CB518',
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkRowPremium: {
    borderWidth: 1,
    borderColor: colors.brand.premiumBorder,
    backgroundColor: colors.brand.premiumMuted,
    borderRadius: 12,
  },
  linkLabelPremium: {
    color: colors.brand.premiumLight,
    fontWeight: '700',
  },
  drawerScroll: {
    flex: 1,
    marginTop: 8,
  },
  drawerScrollContent: {
    paddingBottom: 40,
    gap: 32,
  },
  drawerSection: {
    gap: 4,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.brand.textSecondary,
    marginBottom: 8,
    marginLeft: 24,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  linkRowActive: {
    backgroundColor: 'rgba(124, 181, 24, 0.15)',
    borderRadius: 12,
  },
  linkLabelActive: {
    color: colors.brand.secondary,
    fontWeight: '700',
  },
  drawerFooter: {
    marginTop: 'auto',
    borderTopWidth: 1,
    borderTopColor: 'rgba(26, 51, 41, 0.08)',
    padding: 24,
    backgroundColor: colors.brand.surfaceMuted,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.brand.surface,
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(26, 51, 41, 0.12)',
  },
  logoutText: {
    color: colors.brand.text,
    fontWeight: '600',
    fontSize: 14,
  },
  versionText: {
    textAlign: 'center',
    marginTop: 16,
    fontSize: 10,
    color: colors.brand.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    fontWeight: '600',
  },
  tabDisabled: {
    opacity: 0.5,
  },
  fabLayer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20,
    overflow: 'visible',
  },
});
