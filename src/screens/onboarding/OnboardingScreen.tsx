import React, { useMemo, useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  ActivityIndicator,
  Platform,
  Alert,
} from 'react-native';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Building2,
  MapPinCheck,
  Compass,
  ImagePlus,
  Briefcase,
  PlusCircle,
  SearchX,
  User,
} from 'lucide-react-native';
import { BackIcon, LocationIcon, CloseIcon } from '@/components/ui/ActionIcons';
import Toast from 'react-native-toast-message';
import { DemographicFields, demographicSummary } from '@/components/profile/DemographicFields';
import { EMPTY_DEMOGRAPHICS, getDemographics, saveDemographics, type Demographics } from '@/services/demographics.service';
import { OnboardingPreview, OnboardingProgress } from '@/components/onboarding/OnboardingPanels';
import { Button, PushButton, UserAvatar } from '../../components/ui';
import { BrandMark } from '@/components/ui/BrandMark';
import { onboardingSteps, type StepId } from '@/utils/onboarding';
import { CATEGORY_VISUAL_LABELS, CATEGORY_VISUAL_SLUGS, type CategoryVisualSlug } from '@/constants/category-visuals';
import { OnboardingNeighborhood } from '@/components/onboarding/OnboardingNeighborhood';
import { AvatarPresetPicker } from '@/components/onboarding/AvatarPresetPicker';
import { OnboardingTiersStep } from '@/components/onboarding/OnboardingTiersStep';
import { OnboardingEclaireurCtaStep } from '@/components/onboarding/OnboardingEclaireurCtaStep';
import { OnboardingThemesStep } from '@/components/onboarding/OnboardingThemesStep';
import {
  applyOnboardingPermissionPack, AlertOptions, PermissionAction, usePhoneAccess, onboardingPackLines,
  DEFAULT_ONBOARDING_ALERT_PACK,
  OnboardingPermissionsStep,
  type OnboardingAlertPack,
} from '@/components/onboarding/OnboardingPermissionsStep';
import {
  OnboardingCreateWhyStep,
  type CreateIntent,
} from '@/components/onboarding/OnboardingCreateWhyStep';
import {
  OnboardingConnectorStep,
  type ConnectorDraft,
} from '@/components/onboarding/OnboardingConnectorStep';
import { OnboardingModeHintStep } from '@/components/onboarding/OnboardingModeHintStep';
import { OnboardingPushPolicyStep } from '@/components/onboarding/OnboardingPushPolicyStep';
import { OnboardingMessagingStep } from '@/components/onboarding/OnboardingMessagingStep';
import { OnboardingStepFrame } from '@/components/onboarding/OnboardingStepFrame';
import { rememberAppFirstOpen } from '@/services/settings-tour-reminder.service';
import { useDiscoveryFiltersStore } from '@/store';
import { useSharedValue } from 'react-native-reanimated';
import { colors, spacing, typography, borderRadius } from '../../constants/theme';
import {
  ACCOUNT_KIND_OPTIONS,
  PRO_SUBTYPE_OPTIONS,
  type AccountKind,
  type ProSubtype,
} from '@/constants/accountIdentity';
import { roleForAccountKind } from '@/utils/accountIdentity';
import { useAuth } from '../../hooks';
import { ProfileService } from '@/services/profile.service';
import { PreferencesService } from '@/services/preferences.service';
import { useImagePicker } from '@/hooks/useImagePicker';
import { supabase } from '@/lib/supabase/client';
import { MapboxService, type GeocodeResult } from '@/services/mapbox.service';
import { setHomeLocationFromCoords } from '@/services/push.service';
import { PREMIUM_PLANS } from '@/services/subscription.service';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAutoScrollOnFocus } from '@/hooks/useAutoScrollOnFocus';
import { haptics } from '@/utils/haptics';
import {
  normalizeProfileVisibility,
  type ProfileMessagingVisibility,
} from '@/utils/messaging-access';
import { features, homeDashboardEnabled } from '@/config/features';
import { useHomeLayout } from '@/store/homeLayoutStore';
import { presetLayout, presets, type HomeLayout } from '@/utils/home-preferences';
import { OnboardingHomeStep } from '@/components/onboarding/OnboardingHomeStep';
import {
  buildPushPersonalizationAnswers,
  type PushPolicy,
} from '@/utils/push-personalization';

const stepLabels: Partial<Record<StepId, string>> = {
  identity: 'Mon profil', location: 'Mon territoire', themes: 'Mes envies', home: 'Mon accueil', messaging: 'Mes échanges',
  push_policy: 'Mes alertes', permissions: 'Mon rythme', review: 'Mon bilan',
};

const ACCOUNT_KIND_ICONS: Record<AccountKind, typeof User> = {
  particulier: User,
  professionnel: Briefcase,
};

const SEARCH_MIN_CHARS = 2;
const SEARCH_DEBOUNCE_MS = 300;

export default function OnboardingScreen() {
  const router = useRouter();
  const { replay } = useLocalSearchParams<{ replay?: string }>();
  const isReplay = replay === '1' || replay === 'true';
  const { profile, user, refreshProfile } = useAuth();
  const { pickImage, takePhoto } = useImagePicker();
  const insets = useSafeAreaInsets();
  const locationInputRef = useRef<TextInput | null>(null);
  const { scrollViewRef, registerFieldRef, handleInputFocus, handleScroll } = useAutoScrollOnFocus();

  const fallbackDisplayName = useMemo(() => {
    const fromProfile = profile?.display_name?.trim();
    if (fromProfile) return fromProfile;
    const email = profile?.email || user?.email || '';
    const localPart = email.split('@')[0]?.trim();
    return localPart || '';
  }, [profile?.display_name, profile?.email, user?.email]);

  const [stepIndex, setStepIndex] = useState(0);
  const stepDirection = useSharedValue(1);
  const [displayName, setDisplayName] = useState(fallbackDisplayName);
  const [showDetails, setShowDetails] = useState(false);
  const demographicsEdited = useRef(false);
  const [demographics, setDemographics] = useState<Demographics>(EMPTY_DEMOGRAPHICS);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    void getDemographics(user.id)
      .then((value) => {
        if (!cancelled && !demographicsEdited.current) setDemographics(value);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user?.id]);
  const [bio, setBio] = useState(profile?.bio || '');
  const [accountKind, setAccountKind] = useState<AccountKind>(() => {
    if (
      features.diffuseur &&
      (profile?.role === 'professionnel' || profile?.role === 'institutionnel')
    ) {
      return 'professionnel';
    }
    return 'particulier';
  });
  const [proSubtype, setProSubtype] = useState<ProSubtype | null>(
    (profile?.pro_subtype as ProSubtype | null | undefined) ?? null,
  );
  /** B2C only: discover + create. Never créateur pur. Gated by FEATURE_EVENT_CREATE. */
  const [particulierAlsoCreates, setParticulierAlsoCreates] = useState(
    features.eventCreate &&
      Boolean(profile?.can_create) &&
      profile?.role === 'particulier',
  );
  const [addressSearch, setAddressSearch] = useState('');
  const [addressResults, setAddressResults] = useState<GeocodeResult[]>([]);
  const [selectedAddress, setSelectedAddress] = useState<GeocodeResult | null>(null);
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url || '');
  const [coverUrl, setCoverUrl] = useState(profile?.cover_url || '');
  const [themeSlugs, setThemeSlugs] = useState<string[]>(() => [...CATEGORY_VISUAL_SLUGS]);
  const [createThemeSlugs, setCreateThemeSlugs] = useState<string[] | null>(null);
  const creatorChoices = createThemeSlugs ?? (profile?.creator_category_slugs?.length
    ? profile.creator_category_slugs : [...CATEGORY_VISUAL_SLUGS]);
  const [createIntent, setCreateIntent] = useState<CreateIntent | null>(null);
  const [connectorDraft, setConnectorDraft] = useState<ConnectorDraft>({ status: 'none' });
  const [facebook, setFacebook] = useState(profile?.facebook_url || '');
  const [instagram, setInstagram] = useState(profile?.instagram_url || '');
  const [tiktok, setTiktok] = useState(profile?.tiktok_url || '');

  const [isLoading, setIsLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const access = usePhoneAccess();
  const permissionsBusy = access.busy;
  const [editing, setEditing] = useState(false);
  const [preferencesReady, setPreferencesReady] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [alertPack, setAlertPack] = useState<OnboardingAlertPack>(DEFAULT_ONBOARDING_ALERT_PACK);
  useEffect(() => {
    let active = true;
    if (!user?.id) return;
    void PreferencesService.getMine(user.id).then(prefs => {
      if (!active) return;
      setThemeSlugs(prefs.preferred_category_slugs?.length ? prefs.preferred_category_slugs : [...CATEGORY_VISUAL_SLUGS]);
      setPushPolicy(prefs.push_personalization?.policy ?? null);
      setAlertPack({
        supportsV2: prefs.notify_travel !== undefined,
        travel: !!prefs.notify_travel, marketing: !!prefs.notify_marketing,
        radiusKm: prefs.notify_radius_km, frequency: prefs.notify_frequency,
        maxPerDay: prefs.max_push_per_day, quietStart: prefs.quiet_hours_start, quietEnd: prefs.quiet_hours_end,
        social: prefs.notify_social, proximityLive: prefs.notify_proximity_live,
        push: !!(isReplay || prefs.push_personalization) && prefs.push_enabled,
      });
      setPreferencesReady(true);
    }).catch(() => {
      if (active) setError('Impossible de charger tes préférences.');
    });
    return () => { active = false; };
  }, [user?.id, isReplay, loadAttempt]);
  const [pushPolicy, setPushPolicy] = useState<PushPolicy | null>(null);
  const [profileVisibility, setProfileVisibility] = useState<ProfileMessagingVisibility>('private');
  const [uploadTarget, setUploadTarget] = useState<'avatar' | 'cover' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void rememberAppFirstOpen();
  }, []);

  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchSeq = useRef(0);
  const [gpsState, setGpsState] = useState<'idle' | 'pending' | 'found' | 'failed'>('idle');
  // Zero allows automatic detection. Manual edits suspend it until an explicit retry.
  const [gpsAttempt, setGpsAttempt] = useState<number | null>(0);
  const profilePersisted = useRef(false);
  const displayNameSeededRef = useRef(Boolean(fallbackDisplayName.trim()));
  const visibilitySeededRef = useRef(false);

  const isProfessionnel = features.diffuseur && accountKind === 'professionnel';
  const canCreate =
    features.eventCreate &&
    (isProfessionnel || (accountKind === 'particulier' && particulierAlsoCreates));
  const isUploading = uploadTarget !== null;

  const visibleAccountKinds = useMemo(
    () =>
      features.diffuseur
        ? ACCOUNT_KIND_OPTIONS
        : ACCOUNT_KIND_OPTIONS.filter((o) => o.value === 'particulier'),
    [],
  );

  const configureHome = homeDashboardEnabled && !isProfessionnel;
  const { layout, save: saveHome } = useHomeLayout(configureHome);
  const [homeDraft, setHomeDraft] = useState<HomeLayout>();
  const home = homeDraft ?? layout ?? presetLayout();
  const steps = useMemo(() => onboardingSteps(isProfessionnel, particulierAlsoCreates, features.offers, homeDashboardEnabled),
    [isProfessionnel, particulierAlsoCreates]);
  const local = pushPolicy === 'local';
  const pushActive = alertPack.push && access.phone.notifications === 'granted';
  const proximityActive = pushActive && access.phone.location === 'granted' && access.phone.background === 'granted';

  const stepId = steps[Math.min(stepIndex, steps.length - 1)];
  useEffect(() => {
    Keyboard.dismiss();
    scrollViewRef.current?.scrollTo({ y: 0, animated: false });
  }, [stepId, scrollViewRef]);

  const totalSteps = steps.length;
  const isLastStep = stepIndex >= totalSteps - 1;
  const isMarketingStep =
    stepId === 'tiers' || stepId === 'eclairer' || stepId === 'mode_hint';
  const progressSteps = steps.filter(
    (id) =>
      id !== 'tiers' && id !== 'eclairer' && id !== 'mode_hint',
  );

  const identityReady =
    !!displayName.trim() &&
    (accountKind === 'particulier' || (accountKind === 'professionnel' && !!proSubtype));

  const canContinue = (
    (stepId === 'identity' && identityReady) ||
    (stepId === 'create_why' && !!createIntent) ||
    (stepId === 'location' && !!selectedAddress) ||
    (stepId === 'push_policy' && !!pushPolicy) ||
    !['identity', 'create_why', 'location', 'push_policy'].includes(stepId)
  );

  const toggleThemeSlug = (slug: CategoryVisualSlug) => {
    setThemeSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug],
    );
  };

  const toggleCreateThemeSlug = (slug: CategoryVisualSlug) => {
    setCreateThemeSlugs(creatorChoices.includes(slug)
      ? creatorChoices.filter(s => s !== slug) : [...creatorChoices, slug]);
  };

  useEffect(() => {
    if (!profile && user) {
      refreshProfile();
    }
  }, [profile, refreshProfile, user]);

  // One-shot seed when profile/email arrives after mount — never re-fill after user clears.
  useEffect(() => {
    if (displayNameSeededRef.current) return;
    if (!fallbackDisplayName.trim()) return;
    displayNameSeededRef.current = true;
    setDisplayName((current) => (current.trim() ? current : fallbackDisplayName));
  }, [fallbackDisplayName]);

  useEffect(() => {
    if (visibilitySeededRef.current || !profile?.onboarding_completed) return;
    visibilitySeededRef.current = true;
    setProfileVisibility(normalizeProfileVisibility(profile.profile_visibility));
  }, [profile?.onboarding_completed, profile?.profile_visibility]);

  useEffect(() => {
    if (stepIndex >= steps.length) {
      setStepIndex(steps.length - 1);
    }
  }, [stepIndex, steps.length]);

  useEffect(
    () => () => {
      searchSeq.current++;
      if (searchTimer.current) clearTimeout(searchTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (stepId !== 'location' || access.phone.location !== 'granted' ||
        gpsAttempt === null || selectedAddress || addressSearch) return;
    let active = true;
    setGpsState('pending');
    setError(null);
    const timeout = setTimeout(() => {
      active = false;
      setGpsState('failed');
    }, 10000);

    async function detectCity() {
      try {
        const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (!active) return;
        // Store the municipality centre, never the device fix, as the home location.
        const place = await MapboxService.reverse(coords.latitude, coords.longitude, { types: 'place' });
        if (!active) return;
        if (!place?.city) {
          setGpsState('failed');
          return;
        }
        setSelectedAddress(place);
        setAddressSearch(place.label);
        setGpsState('found');
        Keyboard.dismiss();
      } catch {
        if (active) setGpsState('failed');
      } finally {
        clearTimeout(timeout);
      }
    }
    void detectCity();
    return () => {
      active = false;
      clearTimeout(timeout);
      setGpsState(state => state === 'pending' ? 'idle' : state);
    };
  }, [access.phone.location, addressSearch, gpsAttempt, selectedAddress, stepId]);

  const handleSearchChange = useCallback((query: string) => {
    setGpsAttempt(null);
    setGpsState('idle');
    setError(null);
    setAddressSearch(query);
    setSelectedAddress(null);
    if (searchTimer.current) clearTimeout(searchTimer.current);

    const seq = ++searchSeq.current;
    setAddressResults([]);
    if (query.trim().length < SEARCH_MIN_CHARS) {
      setAddressResults([]);
      setLocationLoading(false);
      return;
    }

    setLocationLoading(true);
    searchTimer.current = setTimeout(async () => {
      try {
        const results = await MapboxService.search(query, {
          types: 'place,locality,neighborhood',
        });
        if (seq !== searchSeq.current) return;
        setAddressResults(results);
      } catch {
        if (seq === searchSeq.current) setError('Impossible de chercher ce lieu.');
      } finally {
        if (seq === searchSeq.current) setLocationLoading(false);
      }
    }, SEARCH_DEBOUNCE_MS);
  }, []);

  const handleSelectLocation = useCallback((item: GeocodeResult) => {
    setGpsAttempt(null);
    searchSeq.current++;
    setGpsState('idle');
    haptics.selection();
    Keyboard.dismiss();
    setSelectedAddress(item);
    setAddressSearch(item.label);
    setAddressResults([]);
  }, []);

  const uploadImage = useCallback(
    async (target: 'avatar' | 'cover', source: 'library' | 'camera' = 'library') => {
      if (!user?.id) {
        setError('Connecte-toi pour envoyer une image.');
        return;
      }

      const pickerOptions =
        target === 'avatar'
          ? { allowsEditing: true as const, aspect: [1, 1] as [number, number] }
          : { allowsEditing: true as const };
      const asset =
        source === 'camera' ? await takePhoto(pickerOptions) : await pickImage(pickerOptions);
      if (!asset?.uri) return;
      setError(null);
      setUploadTarget(target);
      try {
        const response = await fetch(asset.uri);
        const arrayBuffer = await response.arrayBuffer();
        const ext = asset.uri.split('.').pop() || 'jpg';
        const fileName = `${target}-${Date.now()}.${ext}`;
        const path =
          target === 'avatar'
            ? `avatars/${user.id}/${fileName}`
            : `profile-covers/${user.id}/${fileName}`;
        const bucket = process.env.EXPO_PUBLIC_SUPABASE_AVATAR_BUCKET || 'avatar';
        const contentType =
          response.headers.get('content-type') ||
          (ext.toLowerCase() === 'png' ? 'image/png' : 'image/jpeg');
        const { error: uploadError } = await supabase.storage.from(bucket).upload(path, arrayBuffer, {
          contentType,
          upsert: true,
        });
        if (uploadError) throw uploadError;
        const { data } = supabase.storage.from(bucket).getPublicUrl(path);
        if (target === 'avatar') setAvatarUrl(data.publicUrl);
        else setCoverUrl(data.publicUrl);
        haptics.light();
      } catch {
        setError("L'image n'a pas pu être envoyée. Réessaie.");
      } finally {
        setUploadTarget(null);
      }
    },
    [pickImage, takePhoto, user?.id],
  );

  const chooseAvatarPhoto = useCallback(() => {
    Alert.alert('Photo de profil', 'Choisis une option', [
      { text: 'Galerie', onPress: () => void uploadImage('avatar', 'library') },
      { text: 'Prendre une photo', onPress: () => void uploadImage('avatar', 'camera') },
      { text: 'Annuler', style: 'cancel' },
    ]);
  }, [uploadImage]);

  const rememberDiscoveryPlace = () => {
    if (!selectedAddress) return;
    const label =
      selectedAddress.city ||
      selectedAddress.label.split(',')[0]?.trim() ||
      selectedAddress.label;
    // The residence is a fallback, not an explicit search overriding GPS.
    useDiscoveryFiltersStore.getState().addPlaceHistory(label);
  };

  const trackOnboardingCompleted = () => {
    void import('@/services/analytics.service').then(({ AnalyticsService }) => {
      AnalyticsService.track('onboarding_completed', { city_present: Boolean(selectedAddress) });
    });
  };

  const finishToHome = () => {
    haptics.success();
    rememberDiscoveryPlace();
    router.replace('/(tabs)');
    trackOnboardingCompleted();
  };

  const finishToSettings = async () => {
    haptics.selection();
    if (!profilePersisted.current) {
      const saved = await persistProfile();
      if (!saved) return;
    }
    rememberDiscoveryPlace();
    router.replace('/(tabs)/settings' as any);
    trackOnboardingCompleted();
  };

  const persistProfile = async (): Promise<boolean> => {
    if (!user) return false;
    if (profilePersisted.current && profile?.onboarding_completed) return true;

    setError(null);
    setIsLoading(true);
    try {
      const activeProfile = profile || (await refreshProfile());
      if (!activeProfile) {
        setError('Profil indisponible, réessayez dans quelques secondes.');
        return false;
      }

      const answers = buildPushPersonalizationAnswers({ policy: pushPolicy, answeredAt: new Date().toISOString() });
      if (!answers || !selectedAddress || !identityReady || !preferencesReady) {
        setError('Vérifie ton profil, ta ville et tes alertes.');
        return false;
      }
      if (!await setHomeLocationFromCoords(selectedAddress.latitude, selectedAddress.longitude)) {
        setError('Impossible d’enregistrer ta ville. Réessaie dans un instant.');
        return false;
      }
      if (configureHome && homeDraft) {
        if (!layout) {
          setError('Ton accueil se prépare encore. Réessaie dans un instant.');
          return false;
        }
        await saveHome(homeDraft);
      }
      await applyOnboardingPermissionPack(user.id, alertPack, answers, isProfessionnel ? undefined : themeSlugs);
      if (demographicsEdited.current) await saveDemographics(user.id, demographics);

      const resolvedCity =
        selectedAddress?.city ||
        selectedAddress?.label.split(',')[0] ||
        profile?.city ||
        '';
      const resolvedRegion = selectedAddress?.region || profile?.region || 'France';

      const basePayload = {
        display_name: displayName.trim(),
        bio: canCreate ? bio.trim() || null : null,
        role: roleForAccountKind(accountKind),
        city: resolvedCity,
        region: resolvedRegion,
        avatar_url: avatarUrl || null,
        cover_url: canCreate ? coverUrl || null : null,
        facebook_url: canCreate ? facebook.trim() || null : null,
        instagram_url: canCreate ? instagram.trim() || null : null,
        tiktok_url: canCreate ? tiktok.trim() || null : null,
        profile_visibility: profileVisibility,
        onboarding_completed: true,
      };

      const identityPayload: {
        can_create: boolean;
        active_mode: 'discover' | 'create';
        pro_subtype: ProSubtype | null;
        create_intent?: CreateIntent | null;
        creator_category_slugs?: string[];
      } = {
        can_create: canCreate,
        active_mode: isProfessionnel ? 'create' : 'discover',
        pro_subtype: isProfessionnel ? proSubtype : null,
      };

      if (!isProfessionnel && particulierAlsoCreates) {
        identityPayload.create_intent = createIntent;
        if (createThemeSlugs !== null) identityPayload.creator_category_slugs = createThemeSlugs;
      }

      try {
        await ProfileService.updateProfile(activeProfile.id, {
          ...basePayload,
          ...identityPayload,
        });
      } catch (identityErr) {
        // Migration columns may be absent — persist core fields.
        console.warn(
          'Identity columns unavailable; saving profile without can_create/pro_subtype',
          identityErr,
        );
        try {
          await ProfileService.updateProfile(activeProfile.id, {
            ...basePayload,
            can_create: canCreate,
            active_mode: isProfessionnel ? 'create' : 'discover',
            pro_subtype: isProfessionnel ? proSubtype : null,
          });
        } catch {
          await ProfileService.updateProfile(activeProfile.id, basePayload);
        }
      }

      await refreshProfile();
      profilePersisted.current = true;
      return true;
    } catch (err) {
      console.error('Error completing onboarding:', err);
      setError(err instanceof Error ? err.message : 'Erreur de mise à jour du profil');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const goNext = async () => {
    setError(null);
    if (!preferencesReady) {
      setLoadAttempt(value => value + 1);
      return;
    }
    if (stepId === 'create_themes') setCreateThemeSlugs(creatorChoices);

    if (editing) {
      setEditing(false);
      if (stepId === 'identity' && (isProfessionnel || particulierAlsoCreates)) {
        stepDirection.value = 1;
        setStepIndex(1);
        return;
      }
      stepDirection.value = 1;
      setStepIndex(steps.indexOf('review'));
      return;
    }

    if (stepId === 'review') {
      const saved = await persistProfile();
      if (!saved) return;
      if (isProfessionnel || isLastStep) {
        finishToHome();
        return;
      }
      haptics.light();
      stepDirection.value = 1;
      setStepIndex((prev) => Math.min(prev + 1, totalSteps - 1));
      return;
    }

    if (stepId === 'eclairer' || stepId === 'mode_hint') {
      if (stepId === 'eclairer' && particulierAlsoCreates) {
        haptics.light();
        stepDirection.value = 1;
        setStepIndex((prev) => Math.min(prev + 1, totalSteps - 1));
        return;
      }
      finishToHome();
      return;
    }

    if (isLastStep) {
      finishToHome();
      return;
    }

    haptics.light();
    stepDirection.value = 1;
    setStepIndex((prev) => Math.min(prev + 1, totalSteps - 1));
  };

  const goBack = () => {
    setError(null);
    if (isLoading || isUploading || permissionsBusy) return;
    if (editing && !canContinue) {
      setError('Complète cette étape pour revenir au bilan.');
      return;
    }
    if (editing) {
      setEditing(false);
      setStepIndex(steps.indexOf('review'));
      return;
    }
    if (stepIndex <= 0) return;
    if (isMarketingStep) profilePersisted.current = false;
    haptics.selection();
    stepDirection.value = -1;
    setStepIndex((prev) => Math.max(0, prev - 1));
  };

  const exitReplay = () => {
    haptics.selection();
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(tabs)');
  };

  const skipOptionalStep = () => {
    if (stepId === 'home') setHomeDraft(undefined);
    setError(null);
    haptics.selection();
    stepDirection.value = 1;
    setStepIndex(prev => prev + 1);
  };

  const continueFree = async () => {
    haptics.selection();
    if (!profilePersisted.current) {
      const saved = await persistProfile();
      if (!saved) return;
    }
    finishToHome();
  };

  const handleUnlockTease = (plan: 'monthly' | 'annual') => {
    haptics.light();
    Toast.show({
      type: 'info',
      text1: 'Les achats dans l’app arrivent bientôt',
      text2: `Offre Éclaireur ${PREMIUM_PLANS[plan].label} — le paiement store n’est pas encore branché.`,
    });
    finishToHome();
  };

  const primaryTitle = !preferencesReady && error ? 'Réessayer'
    : editing ? 'Revenir au bilan'
    : stepId === 'identity' ? 'Choisir ma ville'
    : stepId === 'location' && !isProfessionnel ? 'Choisir mes envies'
    : stepId === 'themes' && configureHome ? 'Personnaliser mon accueil'
    : (stepId === 'themes' || stepId === 'home') && !particulierAlsoCreates ? 'Choisir qui peut m’écrire'
    : stepId === 'messaging' ? 'Choisir mes alertes'
    : stepId === 'push_policy' ? 'Régler mon rythme'
    : stepId === 'permissions' && !canCreate && !isProfessionnel ? 'Vérifier mes choix'
    : stepId === 'review' ? (isLastStep ? 'Terminer ma configuration' : 'Enregistrer mon profil')
    : stepId === 'mode_hint' ? 'Voir les moments'
    : stepId === 'tiers' ? 'Voir l’offre Éclaireur'
    : stepId === 'eclairer' ? 'Choisir l’offre annuelle' : 'Continuer';

  const showSkip = !editing && ['home', 'create_themes', 'creator', 'connector'].includes(stepId);
  const reviewRow = (id: StepId, detail: string) => (
    <TouchableOpacity style={styles.reviewCard} accessibilityRole="button" disabled={isLoading}
      onPress={() => {
        setError(null);
        setEditing(true);
        stepDirection.value = -1;
        setStepIndex(steps.indexOf(id));
      }}>
      <View style={styles.selectionCopy}>
        <Text style={styles.label}>{stepLabels[id]}</Text>
        <Text style={styles.reviewDetail}>{detail}</Text>
      </View>
      <Text style={styles.editLocationText}>Modifier</Text>
    </TouchableOpacity>
  );
  const showContinueFree = isMarketingStep;
  const activeKindDescription = ACCOUNT_KIND_OPTIONS.find(
    (option) => option.value === accountKind,
  )?.description;
  const activeSubtypeDescription = PRO_SUBTYPE_OPTIONS.find(
    (option) => option.value === proSubtype,
  )?.description;
  const showNoResults =
    stepId === 'location' &&
    !locationLoading &&
    !selectedAddress &&
    addressSearch.trim().length >= SEARCH_MIN_CHARS &&
    addressResults.length === 0;

  return (
    <KeyboardAvoidingView
      style={styles.wrapper}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={0}
    >
      <View style={[styles.chrome, { paddingTop: insets.top + spacing.sm }]}>
        {isReplay ? (
          <View style={styles.replayTopBar}>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={exitReplay}
              accessibilityRole="button"
              accessibilityLabel="Quitter l'onboarding"
              hitSlop={12}
            >
              <CloseIcon size={20} color={colors.brand.text} />
              <Text style={styles.closeText}>Fermer</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {isMarketingStep ? (
          <View style={styles.stepHeader}>
            <View style={styles.stepHeaderRow}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={goBack}
                accessibilityRole="button"
                accessibilityLabel="Revenir à l'étape précédente"
              >
                <BackIcon size={20} color={colors.brand.text} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={continueFree}
                accessibilityRole="button"
                accessibilityLabel="Rester sur l'offre gratuite"
                hitSlop={12}
              >
                <CloseIcon size={20} color={colors.brand.text} />
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.stepHeader}>
            <View style={styles.stepHeaderRow}>
              {stepIndex === 0 && !editing ? <View style={styles.brandSlot}><BrandMark size={30} /></View> : <TouchableOpacity
                style={styles.backButton}
                onPress={goBack}
                accessibilityRole="button"
                accessibilityLabel="Revenir à l'étape précédente"
              >
                <BackIcon size={20} color={colors.brand.text} />
              </TouchableOpacity>}
              <Text style={styles.progressLabel}>
                {stepLabels[stepId] ?? 'Étape'} · {progressSteps.indexOf(stepId) + 1} / {progressSteps.length}
              </Text>
              <OnboardingProgress current={progressSteps.indexOf(stepId) + 1} total={progressSteps.length} />
            </View>
          </View>
        )}

      </View>
      <ScrollView
        ref={scrollViewRef}
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          { paddingTop: spacing.md, paddingBottom: spacing.lg },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        testID="onboarding-content"
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        <OnboardingStepFrame stepKey={stepId} direction={stepDirection}>
        {stepId === 'identity' && (
          <View key="identity" style={styles.stepContainer}>
            <Text style={styles.stepTitle} accessibilityRole="header">
              {features.diffuseur ? 'Qui es-tu ici ?' : 'Comment t’appeler ?'}
            </Text>
            <Text style={styles.helper}>
              {features.diffuseur
                ? 'Particulier pour découvrir, professionnel pour publier au nom d’une activité.'
                : 'Trouve des sorties près de toi, explore la carte et garde tes coups de cœur dans ton agenda.'}
            </Text>

            <View style={styles.inputGroup}>
              <TextInput
                style={styles.input}
                placeholder="Ton prénom ou un pseudo"
                placeholderTextColor={colors.brand.textSecondary}
                value={displayName}
                onChangeText={setDisplayName}
                maxLength={50}
                returnKeyType="done"
                accessibilityLabel="Nom d'affichage"
                ref={registerFieldRef('displayName')}
                onFocus={() => handleInputFocus('displayName')}
              />
            </View>

            <Text style={styles.meta}>Ton pseudo et ton portrait sont visibles par les membres.</Text>
            <AvatarPresetPicker
              previewName={displayName}
              selectedUrl={avatarUrl || null}
              onSelectPreset={setAvatarUrl}
              onPressPhoto={chooseAvatarPhoto}
              photoBusy={uploadTarget === 'avatar'}
            />
            <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: showDetails }}
              style={{ minHeight: 44, justifyContent: 'center' }} onPress={() => setShowDetails(value => !value)}>
              <Text style={styles.label}>{showDetails ? 'Réduire les détails' : '+ Âge et foyer · facultatif'}</Text>
            </TouchableOpacity>
            {showDetails && <DemographicFields heading="Un peu plus sur toi" value={demographics}
              onChange={value => { demographicsEdited.current = true; setDemographics(value); }} />}

            {features.diffuseur ? (
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Je suis :</Text>
                <View style={styles.roleChips}>
                  {visibleAccountKinds.map((option) => {
                    const Icon = ACCOUNT_KIND_ICONS[option.value];
                    const active = accountKind === option.value;
                    return (
                      <TouchableOpacity
                        key={option.value}
                        style={[styles.roleChip, active && styles.roleChipActive]}
                        onPress={() => {
                          haptics.selection();
                          setAccountKind(option.value);
                          if (option.value === 'particulier') {
                            setProSubtype(null);
                          } else if (!proSubtype) {
                            setProSubtype('independant');
                          }
                        }}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={`${option.label}. ${option.description}`}
                      >
                        <Icon
                          size={15}
                          color={active ? colors.brand.primary : colors.brand.textSecondary}
                          strokeWidth={2.2}
                        />
                        <Text style={[styles.roleChipLabel, active && styles.roleChipLabelActive]}>
                          {option.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {activeKindDescription ? (
                  <Text style={styles.roleHint}>{activeKindDescription}</Text>
                ) : null}
              </View>
            ) : null}

            {accountKind === 'particulier' && features.eventCreate ? (
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Sur Moments Locaux, je veux :</Text>
                <TouchableOpacity
                  style={[
                    styles.intentRow,
                    !particulierAlsoCreates && styles.intentRowActive,
                  ]}
                  onPress={() => {
                    haptics.selection();
                    setParticulierAlsoCreates(false);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: !particulierAlsoCreates }}
                >
                  <Compass
                    size={18}
                    color={
                      !particulierAlsoCreates
                        ? colors.brand.primary
                        : colors.brand.textSecondary
                    }
                  />
                  <View style={styles.intentCopy}>
                    <Text
                      style={[
                        styles.intentTitle,
                        !particulierAlsoCreates && styles.intentTitleActive,
                      ]}
                    >
                      Découvrir uniquement
                    </Text>
                    <Text style={styles.roleHint}>
                      Carte et favoris, sans publier de moments.
                    </Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.intentRow,
                    particulierAlsoCreates && styles.intentRowActive,
                  ]}
                  onPress={() => {
                    haptics.selection();
                    setParticulierAlsoCreates(true);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: particulierAlsoCreates }}
                >
                  <PlusCircle
                    size={18}
                    color={
                      particulierAlsoCreates
                        ? colors.brand.primary
                        : colors.brand.textSecondary
                    }
                  />
                  <View style={styles.intentCopy}>
                    <Text
                      style={[
                        styles.intentTitle,
                        particulierAlsoCreates && styles.intentTitleActive,
                      ]}
                    >
                      Découvrir et proposer
                    </Text>
                    <Text style={styles.roleHint}>
                      Tu restes sur la découverte, et tu peux aussi publier des moments.
                    </Text>
                  </View>
                </TouchableOpacity>
                <Text style={styles.roleNote}>
                  La découverte reste toujours disponible.
                </Text>
              </View>
            ) : null}

            {features.diffuseur && accountKind === 'professionnel' ? (
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Ton activité</Text>
                <View style={styles.roleChips}>
                  {PRO_SUBTYPE_OPTIONS.map((option) => {
                    const active = proSubtype === option.value;
                    return (
                      <TouchableOpacity
                        key={option.value}
                        style={[styles.roleChip, active && styles.roleChipActive]}
                        onPress={() => {
                          haptics.selection();
                          setProSubtype(option.value);
                        }}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={`${option.label}. ${option.description}`}
                      >
                        <Building2
                          size={15}
                          color={active ? colors.brand.primary : colors.brand.textSecondary}
                          strokeWidth={2.2}
                        />
                        <Text
                          style={[styles.roleChipLabel, active && styles.roleChipLabelActive]}
                        >
                          {option.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {activeSubtypeDescription ? (
                  <Text style={styles.roleHint}>{activeSubtypeDescription}</Text>
                ) : null}
                <Text style={styles.roleNote}>
                  Pour participer comme particulier, utilise un autre compte. Celui-ci sert à
                  publier tes moments.
                </Text>
              </View>
            ) : null}
          </View>
        )}

        {stepId === 'create_why' && (
          <View key="create_why" style={styles.stepContainer}>
            <OnboardingCreateWhyStep value={createIntent} onChange={setCreateIntent} />
          </View>
        )}

        {stepId === 'location' && (
          <View key="location" style={styles.stepContainer}>
            <Text style={styles.stepTitle} accessibilityRole="header">
              {isProfessionnel ? 'Où es-tu basé ?' : 'Où veux-tu sortir ?'}
            </Text>
            <Text style={styles.helper}>
              {isProfessionnel
                ? 'Choisis la ville où tu publieras tes moments.'
                : 'Quelle ville veux-tu afficher sur ton profil ? Elle servira de point de départ pour tes sorties sans GPS.'}
            </Text>
            {!selectedAddress && !addressSearch.trim() && access.phone.location !== 'unavailable' && (
              <View style={styles.inputGroup}>
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={access.busy || gpsState === 'pending'}
                  style={styles.locate}
                  onPress={() => {
                    Keyboard.dismiss();
                    setGpsAttempt(previous => (previous ?? 0) + 1);
                    if (access.phone.location !== 'granted') void access.ask('location');
                  }}
                >
                  {gpsState === 'pending' || access.busy
                    ? <ActivityIndicator color={colors.brand.text} />
                    : <Compass size={22} color={colors.brand.text} />}
                  <Text style={[styles.label, { flexShrink: 1 }]} accessibilityLiveRegion="polite">
                    {gpsState === 'pending' ? 'Recherche de ta ville…'
                      : access.phone.location === 'denied' ? 'Autoriser le GPS dans les réglages'
                      : 'Utiliser ma position'}
                  </Text>
                </TouchableOpacity>
                <Text style={styles.placeHint}>
                  {gpsState === 'failed' ? 'Ville introuvable. Réessaie ou saisis son nom.'
                    : 'Seule la ville sera retenue. Tu peux aussi la saisir ci-dessous.'}
                </Text>
              </View>
            )}
            <OnboardingNeighborhood place={selectedAddress}>
              {selectedAddress ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={'Modifier le lieu sélectionné, ' + selectedAddress.label}
                  style={[styles.placeRow, styles.placeSelected]}
                  onPress={() => {
                    handleSearchChange('');
                    requestAnimationFrame(() => locationInputRef.current?.focus());
                  }}
                >
                  <MapPinCheck size={24} color={colors.brand.text} />
                  <View style={styles.selectionCopy}>
                    <Text style={styles.meta}>{gpsState === 'found' ? 'Ville détectée' : 'Ton point de départ'}</Text>
                    <Text style={styles.label}>{selectedAddress.label}</Text>
                  </View>
                  <Text style={styles.placeEdit}>Modifier</Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.placeRow}>
                  <LocationIcon size={22} color={colors.brand.secondary} />
                  <TextInput
                    style={[styles.input, styles.placeInput]}
                    placeholder="Ville ou quartier"
                    placeholderTextColor={colors.brand.textSecondary}
                    value={addressSearch}
                    onChangeText={handleSearchChange}
                    autoCapitalize="words"
                    autoCorrect={false}
                    accessibilityLabel="Rechercher une ville ou un quartier"
                    ref={(node) => {
                      locationInputRef.current = node;
                      registerFieldRef('addressSearch')(node);
                    }}
                    onFocus={() => handleInputFocus('addressSearch')}
                  />
                </View>
              )}
            </OnboardingNeighborhood>
            {locationLoading && !selectedAddress ? (
              <View style={styles.searchStatus}>
                <ActivityIndicator size="small" color={colors.brand.secondary} />
                <Text style={styles.meta}>Recherche en cours…</Text>
              </View>
            ) : null}
            {addressResults.length > 0 ? (
              <View style={styles.resultsContainer}>
                {addressResults.map((item) => (
                  <TouchableOpacity
                    key={`${item.latitude}-${item.longitude}-${item.label}`}
                    style={styles.resultRow}
                    onPress={() => handleSelectLocation(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`Choisir ${item.label}`}
                  >
                    <LocationIcon size={16} color={colors.brand.secondary} />
                    <Text style={styles.resultText}>{item.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}
            {showNoResults ? (
              <View style={styles.searchStatus}>
                <SearchX size={16} color={colors.brand.textSecondary} />
                <Text style={styles.meta}>Aucun lieu trouvé. Essaie une autre orthographe.</Text>
              </View>
            ) : null}
            {selectedAddress && access.phone.location !== 'granted' && (
              <PermissionAction access={access} kind="location" />
            )}
          </View>
        )}

        {stepId === 'permissions' && (
          <View key="permissions" style={styles.stepContainer}>
            <OnboardingPermissionsStep access={access} local={local} pack={alertPack} onChange={setAlertPack} />
          </View>
        )}

        {stepId === 'push_policy' && (
          <View key="push_policy" style={styles.stepContainer}>
            <OnboardingPushPolicyStep policy={pushPolicy} onChangePolicy={setPushPolicy} />
            {pushPolicy && <AlertOptions local={local} pack={alertPack} onChange={setAlertPack} />}
          </View>
        )}

        {stepId === 'messaging' && (
          <View key="messaging" style={styles.stepContainer}>
            <OnboardingMessagingStep visibility={profileVisibility} onChange={setProfileVisibility} />
          </View>
        )}

        {stepId === 'themes' && (
          <View key="themes" style={styles.stepContainer}>
            <OnboardingThemesStep
              selected={themeSlugs}
              onToggle={toggleThemeSlug}
              onSelectAll={(slugs) => setThemeSlugs(slugs)}
              title="Qu’est-ce qui te tente ?"
              subtitle="Retire les catégories qui ne te tentent pas. Tu pourras changer tes envies plus tard."
              emptyHint="Aucune sélection"
            />
          </View>
        )}

        {stepId === 'home' && (
          <View key="home" style={styles.stepContainer}>
            <OnboardingHomeStep layout={home} onChange={setHomeDraft} />
          </View>
        )}

        {stepId === 'create_themes' && (
          <View key="create_themes" style={styles.stepContainer}>
            <OnboardingThemesStep
              selected={creatorChoices}
              onToggle={toggleCreateThemeSlug}
              onSelectAll={(slugs) => setCreateThemeSlugs(slugs)}
              title="Qu’est-ce que tu vas proposer ?"
              subtitle="Les types de moments que tu comptes publier. C’est distinct de tes goûts : tu peux ajuster ou passer."
            />
          </View>
        )}

        {stepId === 'creator' && (
          <View key="creator" style={styles.stepContainer}>
            <Text style={styles.stepTitle} accessibilityRole="header">Ton profil quand tu publies</Text>
            <Text style={styles.helper}>
              Optionnel. Tu peux compléter maintenant, ou plus tard depuis ton profil.
            </Text>

            <TouchableOpacity
              style={styles.coverUpload}
              onPress={() => uploadImage('cover')}
              disabled={isUploading}
              accessibilityRole="button"
              accessibilityLabel="Ajouter une image de couverture"
            >
              {uploadTarget === 'cover' ? (
                <ActivityIndicator color={colors.brand.secondary} />
              ) : coverUrl ? (
                <Image source={{ uri: coverUrl }} style={styles.coverPreview} />
              ) : (
                <View style={styles.coverPlaceholder}>
                  <ImagePlus size={20} color={colors.brand.secondary} />
                  <Text style={styles.uploadText}>Ajouter une image de couverture</Text>
                </View>
              )}
            </TouchableOpacity>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Bio</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="En quelques mots, ce que tu proposes…"
                placeholderTextColor={colors.brand.textSecondary}
                value={bio}
                onChangeText={setBio}
                multiline
                numberOfLines={4}
                maxLength={200}
                accessibilityLabel="Bio"
                ref={registerFieldRef('bio')}
                onFocus={() => handleInputFocus('bio')}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Instagram</Text>
              <TextInput
                style={styles.input}
                placeholder="@moncompte ou lien"
                placeholderTextColor={colors.brand.textSecondary}
                value={instagram}
                onChangeText={setInstagram}
                autoCapitalize="none"
                accessibilityLabel="Instagram"
                ref={registerFieldRef('instagram')}
                onFocus={() => handleInputFocus('instagram')}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>TikTok</Text>
              <TextInput
                style={styles.input}
                placeholder="@moncompte ou lien"
                placeholderTextColor={colors.brand.textSecondary}
                value={tiktok}
                onChangeText={setTiktok}
                autoCapitalize="none"
                accessibilityLabel="TikTok"
                ref={registerFieldRef('tiktok')}
                onFocus={() => handleInputFocus('tiktok')}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Facebook</Text>
              <TextInput
                style={styles.input}
                placeholder="URL ou page"
                placeholderTextColor={colors.brand.textSecondary}
                value={facebook}
                onChangeText={setFacebook}
                autoCapitalize="none"
                accessibilityLabel="Facebook"
                ref={registerFieldRef('facebook')}
                onFocus={() => handleInputFocus('facebook')}
              />
            </View>
          </View>
        )}

        {stepId === 'connector' && (
          <View key="connector" style={styles.stepContainer}>
            <OnboardingConnectorStep
              proSubtype={proSubtype}
              value={connectorDraft}
              onChange={setConnectorDraft}
            />
          </View>
        )}

        {stepId === 'review' && (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle} accessibilityRole="header">Ça te ressemble ?</Text>
            <Text style={styles.helper}>Vérifie tes choix. Tu pourras les modifier dans tes paramètres.</Text>
            <OnboardingPreview title={displayName.trim()} detail={selectedAddress?.city || selectedAddress?.label || ''}>
              <View style={styles.avatarRing}>
                <UserAvatar uri={avatarUrl || null} name={displayName} size={62} />
              </View>
            </OnboardingPreview>
            {reviewRow('identity', [avatarUrl ? 'Portrait personnalisé' : 'Initiales', ...demographicSummary(demographics)].join(' · '))}
            {reviewRow('location', [selectedAddress?.label, access.phone.location === 'granted' ? 'GPS autorisé' : 'Sans GPS'].join(' · '))}
            {!isProfessionnel && reviewRow('themes', CATEGORY_VISUAL_SLUGS.every(slug => themeSlugs.includes(slug)) ? 'Tous les thèmes' : themeSlugs.map(slug => CATEGORY_VISUAL_LABELS[slug as CategoryVisualSlug] ?? slug).join(' · ') || 'Tous les thèmes')}
            {configureHome && reviewRow('home',
              (home.custom ? 'Personnalisé' : presets[home.base].name) + ' · ' +
              home.order.length + (home.order.length > 1 ? ' widgets' : ' widget'))}
            {reviewRow('messaging', profileVisibility === 'private' ? 'Contacts mutuels uniquement · Profil visible' : 'Tous les membres · Profil visible')}
            {reviewRow('push_policy', [
              local ? 'Autour de moi' : 'L’essentiel', 'Rappels',
              features.socialPeers && alertPack.social && 'Abonnés et J’aime',
              local && alertPack.travel && (access.phone.location === 'granted' ? 'En déplacement' : 'Séjour en pause'),
              local && alertPack.proximityLive && (proximityActive ? 'Proximité active' : 'Proximité en pause'),
              alertPack.marketing && 'Actualités',
            ].filter(Boolean).join(' · '))}
            {reviewRow('permissions', [
              Platform.OS === 'web' ? 'Notifications sur mobile' : pushActive ? 'Notifications autorisées' : 'Notifications en pause',
              ...onboardingPackLines(alertPack, local),
            ].join(' · '))}
          </View>
        )}

        {stepId === 'tiers' ? <OnboardingTiersStep /> : null}

        {stepId === 'eclairer' ? (
          <OnboardingEclaireurCtaStep onUnlock={handleUnlockTease} />
        ) : null}

        {stepId === 'mode_hint' && (
          <View key="mode_hint" style={styles.stepContainer}>
            <OnboardingModeHintStep />
          </View>
        )}
        </OnboardingStepFrame>

      </ScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]} testID="onboarding-footer">
        {error ? (
          <Text style={styles.errorText} accessibilityRole="alert">
            {error}
          </Text>
        ) : null}

        <View style={styles.buttonGroup}>
          {stepId === 'eclairer' ? (
            <Button
              title={primaryTitle}
              onPress={() => handleUnlockTease('annual')}
              size="lg"
              style={[styles.footerButton, styles.premiumCta]}
              disabled={(preferencesReady ? !canContinue : !error) || isLoading || isUploading || permissionsBusy}
              accessibilityLabel={primaryTitle}
            />
          ) : (
            <PushButton
              label={primaryTitle}
              accessibilityLabel={primaryTitle}
              onPress={() => {
                void goNext();
              }}
              loading={
                isLoading ||
                permissionsBusy ||
                (stepId === 'location' && locationLoading && !!selectedAddress)
              }
              disabled={(preferencesReady ? !canContinue : !error) || isLoading || isUploading || permissionsBusy}
              style={styles.footerPush}
            />
          )}
          {showSkip ? (
            <TouchableOpacity
              onPress={skipOptionalStep}
              style={styles.secondaryFooterButton}
              disabled={isLoading || isUploading}
              accessibilityRole="button"
              accessibilityState={{ disabled: isLoading || isUploading }}
            >
              <Text style={styles.secondaryFooterText}>
                Passer cette étape
              </Text>
            </TouchableOpacity>
          ) : null}
          {showContinueFree ? (
            <Button
              title="Rester sur l'offre gratuite"
              onPress={continueFree}
              variant="ghost"
              size="sm"
              style={styles.secondaryFooterButton}
              disabled={isLoading}
              accessibilityLabel="Rester sur l'offre gratuite"
            />
          ) : null}
          {isLastStep ? (
            <Button
              title="Vérifier mes paramètres"
              onPress={() => {
                void finishToSettings();
              }}
              variant="ghost"
              size="sm"
              style={styles.secondaryFooterButton}
              disabled={isLoading || isUploading || permissionsBusy}
              accessibilityLabel="Vérifier mes paramètres"
            />
          ) : null}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: colors.brand.page,
  },
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  chrome: { paddingHorizontal: 20, backgroundColor: colors.brand.page },
  content: { paddingHorizontal: 20, flexGrow: 1 },
  footer: {
    paddingHorizontal: 20,
    paddingTop: spacing.md,
    backgroundColor: colors.brand.page,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.brand.line,
  },
  secondaryFooterButton: { minHeight: 44, width: '100%', alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.sm },
  secondaryFooterText: { ...typography.label, color: colors.brand.textSecondary, textAlign: 'center' },
  editLocationText: { ...typography.label, color: colors.brand.text, textDecorationLine: 'underline' },
  replayTopBar: {
    alignItems: 'flex-end',
    marginBottom: spacing.sm,
  },
  closeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.xs,
  },
  closeText: {
    ...typography.bodySmall,
    color: colors.brand.text,
    fontWeight: '600',
  },
  stepHeader: {
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  brandSlot: { width: 44, height: 44, justifyContent: 'center' },
  stepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brand.surfaceMuted,
    alignItems: 'center', justifyContent: 'center',
  },
  progressLabel: { ...typography.label, color: colors.brand.text, flexShrink: 1, textAlign: 'center', paddingHorizontal: 6 },
  stepContainer: {
    gap: 12,
    marginBottom: spacing.lg,
  },
  stepTitle: {
    ...typography.h2,
    letterSpacing: -1.1,
    color: colors.brand.text,
  },
  inputGroup: {
    gap: spacing.xs,
  },
  label: {
    ...typography.label,
    color: colors.brand.text,
  },
  input: {
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
    fontWeight: typography.body.fontWeight,
    backgroundColor: colors.brand.surface,
    borderWidth: 1,
    borderColor: colors.neutral[200],
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
    paddingTop: 14,
    paddingBottom: 18,
    minHeight: 56,
    color: colors.brand.text,
    overflow: 'visible',
    ...(Platform.OS === 'android'
      ? { includeFontPadding: false, textAlignVertical: 'center' as const }
      : null),
  },
  textArea: {
    minHeight: 108,
    height: 108,
    paddingTop: 14,
    paddingBottom: 18,
    textAlignVertical: 'top',
  },
  errorText: {
    ...typography.bodySmall,
    color: colors.error[500],
    marginTop: spacing.sm,
  },
  roleChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  roleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    minHeight: 44,
    borderRadius: borderRadius.full,
    backgroundColor: colors.brand.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.neutral[200],
  },
  roleChipActive: {
    borderColor: colors.brand.secondary,
    backgroundColor: colors.brand.secondary,
  },
  roleChipLabel: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.brand.text,
  },
  roleChipLabelActive: {
    color: colors.brand.primary,
    fontWeight: '700',
  },
  roleHint: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    marginTop: spacing.xs,
  },
  roleNote: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    marginTop: spacing.sm,
    lineHeight: 18,
    fontStyle: 'italic',
  },
  intentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.brand.line,
  },
  intentRowActive: {},
  intentCopy: {
    flex: 1,
    gap: 2,
  },
  intentTitle: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.brand.text,
  },
  intentTitleActive: {
    color: colors.brand.primary,
    fontWeight: '700',
  },
  buttonGroup: { gap: spacing.xs },
  footerButton: { width: '100%', minHeight: 56, borderRadius: borderRadius.lg },
  footerPush: { width: '100%', alignSelf: 'stretch' },
  premiumCta: {
    backgroundColor: colors.brand.premium,
  },
  helper: {
    ...typography.bodySmall,
    lineHeight: 21,
    color: colors.brand.textSecondary,
  },
  meta: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.neutral[200],
    minHeight: 60,
  },
  placeInput: { flex: 1, paddingHorizontal: 0, borderWidth: 0 },
  locate: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
    minHeight: 56, padding: 12, borderRadius: 20, backgroundColor: colors.brand.surfaceMuted,
    borderWidth: 1, borderColor: colors.brand.secondary,
  },
  placeSelected: { borderColor: colors.brand.secondary, paddingVertical: 12, borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  placeEdit: { ...typography.label, color: colors.brand.text, textDecorationLine: 'underline' },
  placeHint: { ...typography.caption, color: colors.brand.textSecondary, marginHorizontal: 12, marginTop: 6 },
  searchStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  resultsContainer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.brand.line,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    minHeight: 44,
  },
  resultText: {
    ...typography.bodySmall,
    color: colors.brand.text,
    flex: 1,
  },
  avatarRing: { borderWidth: 2, borderColor: colors.brand.secondary, borderRadius: 60, padding: 3 },
  reviewDetail: { ...typography.bodySmall, color: colors.brand.textSecondary },
  reviewCard: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.sm, backgroundColor: colors.brand.surface, borderRadius: borderRadius.lg, borderWidth: 1, borderColor: colors.brand.line },
  selectionCopy: {
    flex: 1,
    gap: 2,
  },
  coverUpload: {
    height: 120,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.neutral[200],
    backgroundColor: colors.brand.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  coverPlaceholder: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  coverPreview: {
    width: '100%',
    height: '100%',
  },
  uploadText: {
    ...typography.bodySmall,
    color: colors.brand.text,
    fontWeight: '600',
  },
});
