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
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Building2,
  Compass,
  ImagePlus,
  Briefcase,
  PlusCircle,
  SearchX,
  User,
} from 'lucide-react-native';
import { BackIcon, LocationIcon, CloseIcon } from '@/components/ui/ActionIcons';
import Toast from 'react-native-toast-message';
import { DemographicFields } from '@/components/profile/DemographicFields';
import { EMPTY_DEMOGRAPHICS, getDemographics, saveDemographics, type Demographics } from '@/services/demographics.service';
import { AppBackground, Button, PushButton, UserAvatar } from '../../components/ui';
import { BrandIcon } from '@/components/ui/BrandIcon';
import { BrandMark } from '@/components/ui/BrandMark';
import { OnboardingNeighborhood } from '@/components/onboarding/OnboardingNeighborhood';
import { AvatarPresetPicker } from '@/components/onboarding/AvatarPresetPicker';
import { isRemoteAvatarUrl } from '@/constants/avatar-presets';
import { OnboardingTiersStep } from '@/components/onboarding/OnboardingTiersStep';
import { OnboardingEclaireurCtaStep } from '@/components/onboarding/OnboardingEclaireurCtaStep';
import { OnboardingThemesStep } from '@/components/onboarding/OnboardingThemesStep';
import {
  applyOnboardingPermissionPack,
  DEFAULT_ONBOARDING_ALERT_PACK,
  OnboardingPermissionsStep,
  type OnboardingAlertPack,
} from '@/components/onboarding/OnboardingPermissionsStep';
import { OnboardingPromisesStep } from '@/components/onboarding/OnboardingPromisesStep';
import { MVP_PROMISE, OnboardingWelcomeStep } from '@/components/onboarding/OnboardingWelcomeStep';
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
import { DISCOVERY_DEFAULT_RADIUS_KM } from '@/constants/filters';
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
import type { CategoryVisualSlug } from '@/constants/category-visuals';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAutoScrollOnFocus } from '@/hooks/useAutoScrollOnFocus';
import { haptics } from '@/utils/haptics';
import {
  normalizeProfileVisibility,
  type ProfileMessagingVisibility,
} from '@/utils/messaging-access';
import { features } from '@/config/features';
import {
  buildPushPersonalizationAnswers,
  type PushPolicy,
} from '@/utils/push-personalization';

type StepId =
  | 'promises'
  | 'welcome'
  | 'identity'
  | 'create_why'
  | 'create_themes'
  | 'location'
  | 'permissions'
  | 'push_policy'
  | 'messaging'
  | 'themes'
  | 'avatar'
  | 'creator'
  | 'connector'
  | 'tiers'
  | 'eclairer'
  | 'mode_hint';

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
  const { height: viewportHeight } = useWindowDimensions();
  const compactPortrait = viewportHeight < 700;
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
  const [demographics, setDemographics] = useState<Demographics>(EMPTY_DEMOGRAPHICS);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    void getDemographics(user.id)
      .then((value) => {
        if (!cancelled) setDemographics(value);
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
  const [themeSlugs, setThemeSlugs] = useState<string[]>([]);
  const [createThemeSlugs, setCreateThemeSlugs] = useState<string[]>([]);
  const [createIntent, setCreateIntent] = useState<CreateIntent | null>(null);
  const [connectorDraft, setConnectorDraft] = useState<ConnectorDraft>({ status: 'none' });
  const [facebook, setFacebook] = useState(profile?.facebook_url || '');
  const [instagram, setInstagram] = useState(profile?.instagram_url || '');
  const [tiktok, setTiktok] = useState(profile?.tiktok_url || '');

  const [isLoading, setIsLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [permissionsBusy, setPermissionsBusy] = useState(false);
  const [alertPack, setAlertPack] = useState<OnboardingAlertPack>(DEFAULT_ONBOARDING_ALERT_PACK);
  useEffect(() => {
    let active = true;
    void PreferencesService.supportsNotificationV2().then((supportsV2) => {
      if (active) setAlertPack((current) => ({ ...current, supportsV2 }));
    });
    return () => { active = false; };
  }, []);
  const [pushPolicy, setPushPolicy] = useState<PushPolicy | null>(null);
  const [profileVisibility, setProfileVisibility] = useState<ProfileMessagingVisibility>('private');
  const [uploadTarget, setUploadTarget] = useState<'avatar' | 'cover' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void rememberAppFirstOpen();
  }, []);

  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchSeq = useRef(0);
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

  const steps: StepId[] = useMemo(() => {
    if (isProfessionnel) {
      return ['welcome', 'promises', 'identity', 'location', 'permissions', 'push_policy', 'messaging', 'avatar', 'creator', 'connector'];
    }
    const marketingTail: StepId[] = features.offers
      ? ['tiers', 'eclairer']
      : features.eventCreate
        ? []
        : [];
    if (particulierAlsoCreates && features.eventCreate) {
      return [
        'welcome',
        'promises',
        'identity',
        'create_why',
        'location',
        'permissions',
        'push_policy',
        'messaging',
        'themes',
        'create_themes',
        'avatar',
        'creator',
        ...(features.offers ? (['tiers', 'eclairer', 'mode_hint'] as StepId[]) : (['mode_hint'] as StepId[])),
      ];
    }
    return ['welcome', 'promises', 'identity', 'location', 'permissions', 'push_policy', 'messaging', 'themes', 'avatar', ...marketingTail];
  }, [isProfessionnel, particulierAlsoCreates]);

  const stepId = steps[Math.min(stepIndex, steps.length - 1)];
  useEffect(() => {
    Keyboard.dismiss();
    scrollViewRef.current?.scrollTo({ y: 0, animated: false });
  }, [stepId, scrollViewRef]);

  const totalSteps = steps.length;
  const isLastStep = stepIndex >= totalSteps - 1;
  const lastProfileStepId: StepId = isProfessionnel
    ? 'connector'
    : particulierAlsoCreates
      ? 'creator'
      : 'avatar';
  const isMarketingStep =
    stepId === 'tiers' || stepId === 'eclairer' || stepId === 'mode_hint';
  const progressSteps = steps.filter(
    (id) =>
      id !== 'promises' && id !== 'welcome' && id !== 'tiers' && id !== 'eclairer' && id !== 'mode_hint',
  );

  const identityReady =
    !!displayName.trim() &&
    (accountKind === 'particulier' || (accountKind === 'professionnel' && !!proSubtype));

  const canContinue =
    stepId === 'promises' ||
    stepId === 'welcome' ||
    (stepId === 'identity' && identityReady) ||
    (stepId === 'create_why' && !!createIntent) ||
    stepId === 'create_themes' ||
    (stepId === 'location' && !!selectedAddress) ||
    stepId === 'permissions' ||
    (stepId === 'push_policy' &&
      buildPushPersonalizationAnswers({
        policy: pushPolicy,
        answeredAt: 'pending',
      }) != null) ||
    stepId === 'messaging' ||
    stepId === 'themes' ||
    stepId === 'avatar' ||
    stepId === 'creator' ||
    stepId === 'connector' ||
    stepId === 'tiers' ||
    stepId === 'eclairer' ||
    stepId === 'mode_hint';

  const persistThemes = async () => {
    if (!user?.id) return;
    try {
      await PreferencesService.updateMine(user.id, {
        preferred_category_slugs: themeSlugs,
      });
    } catch (err) {
      console.warn('preferred_category_slugs not saved during onboarding', err);
    }
  };

  const toggleThemeSlug = (slug: CategoryVisualSlug) => {
    setThemeSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug],
    );
  };

  const toggleCreateThemeSlug = (slug: CategoryVisualSlug) => {
    setCreateThemeSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug],
    );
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
      if (searchTimer.current) clearTimeout(searchTimer.current);
    },
    [],
  );

  const handleSearchChange = useCallback((query: string) => {
    setError(null);
    setAddressSearch(query);
    setSelectedAddress(null);
    if (searchTimer.current) clearTimeout(searchTimer.current);

    if (query.trim().length < SEARCH_MIN_CHARS) {
      setAddressResults([]);
      setLocationLoading(false);
      return;
    }

    setLocationLoading(true);
    searchTimer.current = setTimeout(async () => {
      const seq = ++searchSeq.current;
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
    useDiscoveryFiltersStore.getState().setPlace({
      center: {
        latitude: selectedAddress.latitude,
        longitude: selectedAddress.longitude,
      },
      radiusKm: DISCOVERY_DEFAULT_RADIUS_KM,
      label,
      city: selectedAddress.city,
    });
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
        identityPayload.creator_category_slugs = createThemeSlugs;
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
      if (user) {
        try {
          await saveDemographics(user.id, demographics);
        } catch (demoErr) {
          console.warn('Demographics were not saved', demoErr);
        }
      }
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
    if (stepId === 'location') {
      if (!selectedAddress) return;
      setLocationLoading(true);
      try {
        const ok = await setHomeLocationFromCoords(
          selectedAddress.latitude,
          selectedAddress.longitude,
        );
        if (!ok) console.warn('home_location not saved during onboarding');
      } finally {
        setLocationLoading(false);
      }
    }

    if (stepId === 'permissions' && user?.id) {
      setPermissionsBusy(true);
      try {
        await applyOnboardingPermissionPack(user.id, alertPack);
      } catch {
        setError('Tes préférences n’ont pas pu être enregistrées. Réessaie dans un instant.');
        return;
      } finally {
        setPermissionsBusy(false);
      }
    }

    if (stepId === 'push_policy') {
      const answers = buildPushPersonalizationAnswers({
        policy: pushPolicy,
        answeredAt: new Date().toISOString(),
      });
      if (!answers || !user?.id) {
        setError('Choisis une politique de notifications pour continuer.');
        return;
      }
      setIsLoading(true);
      try {
        await PreferencesService.savePushPersonalization(user.id, answers);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Impossible d’enregistrer ta politique de notifications.',
        );
        return;
      } finally {
        setIsLoading(false);
      }
    }

    if (stepId === 'messaging') {
      const activeProfile = profile || (await refreshProfile());
      if (!activeProfile) {
        setError('Profil indisponible, réessayez dans quelques secondes.');
        return;
      }
      setIsLoading(true);
      try {
        await ProfileService.updateProfile(activeProfile.id, {
          profile_visibility: profileVisibility,
        });
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Impossible d’enregistrer qui peut t’écrire.',
        );
        return;
      } finally {
        setIsLoading(false);
      }
    }

    if (stepId === 'themes') {
      await persistThemes();
      // Décision 5 : préremplir create_themes depuis thèmes découverte si vide
      if (particulierAlsoCreates && createThemeSlugs.length === 0 && themeSlugs.length > 0) {
        setCreateThemeSlugs([...themeSlugs]);
      }
    }

    if (stepId === lastProfileStepId) {
      const saved = await persistProfile();
      if (!saved) return;
      // MVP: avatar is often the last step (no offers/marketing tail).
      // Advancing stepIndex would clamp to the same page and look like Continuer is broken.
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
    if (stepIndex <= 0) return;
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

  /** Skip remaining profile extras and jump to marketing tiers (or finish pro). */
  const skipOptionalToTiers = async () => {
    haptics.selection();
    if (stepId === 'themes') {
      setThemeSlugs([]);
      try {
        if (user?.id) {
          await PreferencesService.updateMine(user.id, { preferred_category_slugs: [] });
        }
      } catch (err) {
        console.warn('preferred_category_slugs clear failed', err);
      }
      stepDirection.value = 1;
      setStepIndex((prev) => Math.min(prev + 1, totalSteps - 1));
      return;
    }
    if (stepId === 'create_themes') {
      stepDirection.value = 1;
      setStepIndex((prev) => Math.min(prev + 1, totalSteps - 1));
      return;
    }
    if (stepId === 'connector') {
      const saved = await persistProfile();
      if (!saved) return;
      finishToHome();
      return;
    }
    const saved = await persistProfile();
    if (!saved) return;
    if (isProfessionnel || isLastStep) {
      finishToHome();
      return;
    }
    const tiersIndex = steps.indexOf('tiers');
    stepDirection.value = 1;
    setStepIndex(tiersIndex >= 0 ? tiersIndex : totalSteps - 1);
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

  const primaryTitle =
    stepId === 'welcome'
      ? 'Commencer'
      : stepId === 'connector'
        ? connectorDraft.status === 'none'
          ? 'Continuer sans relier d’agenda'
          : 'Terminer'
        : stepId === 'mode_hint'
          ? 'Voir les moments'
          : stepId === 'tiers'
            ? 'Voir l’offre Éclaireur'
            : stepId === 'eclairer'
              ? 'Choisir l’offre annuelle'
              : isLastStep
                ? 'Voir les moments'
                : 'Continuer';

  const showSkip =
    stepId === 'themes' ||
    stepId === 'create_themes' ||
    stepId === 'avatar' ||
    stepId === 'creator' ||
    stepId === 'connector';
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
      <AppBackground opacity={0.35} />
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

        {stepId === 'welcome' ? (
          <View style={styles.brandRow}>
            <BrandMark size={22} />
            <Text style={styles.brandLabel}>Moments Locaux</Text>
          </View>
        ) : stepId === 'promises' ? (
          <View style={styles.stepHeader}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={goBack}
              accessibilityRole="button"
              accessibilityLabel="Revenir à l'étape précédente"
            >
              <BackIcon size={20} color={colors.brand.text} />
              <Text style={styles.backText}>Retour</Text>
            </TouchableOpacity>
          </View>
        ) : isMarketingStep ? (
          <View style={styles.stepHeader}>
            <View style={styles.stepHeaderRow}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={goBack}
                accessibilityRole="button"
                accessibilityLabel="Revenir à l'étape précédente"
              >
                <BackIcon size={20} color={colors.brand.text} />
                <Text style={styles.backText}>Retour</Text>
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
              <TouchableOpacity
                style={styles.backButton}
                onPress={goBack}
                accessibilityRole="button"
                accessibilityLabel="Revenir à l'étape précédente"
              >
                <BackIcon size={20} color={colors.brand.text} />
                <Text style={styles.backText}>Retour</Text>
              </TouchableOpacity>
              <Text style={styles.progressLabel}>
                Étape {Math.max(1, progressSteps.indexOf(stepId) + 1)} / {progressSteps.length}
              </Text>
            </View>
            <View
              style={styles.progressBar}
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel="Progression du profil"
              accessibilityValue={{ min: 0, max: progressSteps.length, now: progressSteps.indexOf(stepId) + 1 }}
            >
              {progressSteps.map((id, idx) => (
                <View
                  key={id}
                  style={[
                    styles.progressStep,
                    progressSteps.indexOf(stepId) >= idx && styles.progressStepActive,
                  ]}
                />
              ))}
            </View>
          </View>
        )}

      </View>
      <ScrollView
        ref={scrollViewRef}
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          { paddingTop: spacing.lg, paddingBottom: spacing.lg },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        testID="onboarding-content"
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        <OnboardingStepFrame stepKey={stepId} direction={stepDirection}>
        {stepId === 'promises' && (
          <View style={styles.welcomeHeader}>
            <Text style={styles.welcomeTitle} accessibilityRole="header">
              Découvre ce que{'\n'}Moments Locaux t’offre
            </Text>
            <Text style={styles.welcomeSubtitle}>
              Ouvre les promesses qui te donnent envie.
            </Text>
          </View>
        )}

        {stepId === 'promises' && (
          <View key="promises" style={styles.stepContainer}>
            <OnboardingPromisesStep />
          </View>
        )}

        {stepId === 'welcome' && (
          <View style={styles.welcomeHeader}>
            {!features.diffuseur ? <OnboardingNeighborhood /> : null}
            <Text style={styles.welcomeTitle} accessibilityRole="header">
              {isReplay ? 'Revoir ton profil' : features.diffuseur ? 'Bienvenue sur\nMoments Locaux' : 'De beaux moments,\ntout près.'}
            </Text>
            <Text style={styles.welcomeSubtitle}>
              {isReplay
                ? 'Reprends les étapes : ton nom, ton quartier, tes thèmes et ton portrait.'
                : features.diffuseur
                  ? 'Pour te montrer ce qui se passe près de toi.'
                  : MVP_PROMISE}
            </Text>
          </View>
        )}

        {stepId === 'welcome' && (
          <View key="welcome" style={styles.stepContainer}>
            <OnboardingWelcomeStep
              preferredKind={accountKind}
              onSelectKind={(kind) => {
                if (!features.diffuseur && kind === 'professionnel') return;
                setAccountKind(kind);
                if (kind === 'particulier') {
                  setProSubtype(null);
                } else if (!proSubtype) {
                  setProSubtype('independant');
                }
              }}
              showProfessionnel={features.diffuseur}
            />
          </View>
        )}

        {stepId === 'identity' && (
          <View key="identity" style={styles.stepContainer}>
            <View style={styles.stepEmblem}><BrandIcon name="user" size={36} /></View>
            <Text style={styles.stepTitle} accessibilityRole="header">
              {features.diffuseur ? 'Qui es-tu ici ?' : 'Comment t’appeler ?'}
            </Text>
            <Text style={styles.helper}>
              {features.diffuseur
                ? 'Particulier pour découvrir, professionnel pour publier au nom d’une activité.'
                : 'Ton prénom ou un pseudo, visible par les autres membres.'}
            </Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nom d&apos;affichage</Text>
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

            <DemographicFields value={demographics} onChange={setDemographics} />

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
              {isProfessionnel ? 'Où es-tu basé ?' : 'Où veux-tu explorer ?'}
            </Text>
            <Text style={styles.helper}>
              {isProfessionnel
                ? 'Tes publications s’ancrent sur ce territoire.'
                : 'On affiche les moments autour de ce lieu.'}
            </Text>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Ville ou quartier</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex. Lyon, Bastille, Nantes…"
                placeholderTextColor={colors.brand.textSecondary}
                value={addressSearch}
                onChangeText={handleSearchChange}
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="Rechercher une ville ou un quartier"
                ref={(node) => {
                  locationInputRef.current = node;
                  registerFieldRef('addressSearch')(node);
                }}
                onFocus={() => handleInputFocus('addressSearch')}
              />
            </View>
            {!addressSearch.trim() && !selectedAddress ? <OnboardingNeighborhood compact /> : null}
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
            {selectedAddress ? (
              <View style={styles.selection}>
                <BrandIcon name="pin" size={28} active />
                <View style={styles.selectionCopy}>
                  <Text style={styles.meta}>✓ Ton point de départ</Text>
                  <Text style={styles.info}>{selectedAddress.label}</Text>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Modifier le lieu sélectionné"
                  style={styles.editLocation}
                  onPress={() => {
                    handleSearchChange('');
                    locationInputRef.current?.focus();
                  }}
                >
                  <Text style={styles.editLocationText}>Modifier</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        )}

        {stepId === 'permissions' && (
          <View key="permissions" style={styles.stepContainer}>
            <OnboardingPermissionsStep pack={alertPack} onChange={setAlertPack} />
          </View>
        )}

        {stepId === 'push_policy' && (
          <View key="push_policy" style={styles.stepContainer}>
            <OnboardingPushPolicyStep policy={pushPolicy} onChangePolicy={setPushPolicy} />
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
              title="Qu’est-ce qui t’attire ?"
              subtitle="Choisis ce qui te plaît. Sans sélection, découvre tous les thèmes."
              emptyHint="Tous les thèmes"
            />
          </View>
        )}

        {stepId === 'create_themes' && (
          <View key="create_themes" style={styles.stepContainer}>
            <OnboardingThemesStep
              selected={createThemeSlugs}
              onToggle={toggleCreateThemeSlug}
              onSelectAll={(slugs) => setCreateThemeSlugs(slugs)}
              title="Qu’est-ce que tu vas proposer ?"
              subtitle="Les types de moments que tu comptes publier. C’est distinct de tes goûts : tu peux ajuster ou passer."
            />
          </View>
        )}

        {stepId === 'avatar' && (
          <View key="avatar" style={styles.stepContainer}>
            <Text style={styles.stepTitle} accessibilityRole="header">Choisis un portrait</Text>
            <View style={[styles.avatarIntro, compactPortrait && styles.avatarIntroCompact]}>
              <Text style={[styles.helper, compactPortrait && styles.avatarIntroCopy]}>
                Un visage pour tes rencontres locales. Tu pourras le changer à tout moment.
              </Text>
              <View style={styles.avatarPreviewWrap}>
                <UserAvatar uri={avatarUrl || null} name={displayName} size={compactPortrait ? 64 : 112} />
              </View>
            </View>
            <AvatarPresetPicker
              selectedUrl={avatarUrl || null}
              onSelectPreset={setAvatarUrl}
              onPressPhoto={chooseAvatarPhoto}
              photoBusy={uploadTarget === 'avatar'}
            />
            {avatarUrl && uploadTarget !== 'avatar' ? (
              <Text style={styles.avatarHint}>
                {isRemoteAvatarUrl(avatarUrl)
                  ? 'Touche Photo pour remplacer l’image.'
                  : 'Personnalise ce portrait, ou choisis-en un autre, ou une photo.'}
              </Text>
            ) : null}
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
              disabled={!canContinue || isLoading || isUploading || permissionsBusy}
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
              disabled={!canContinue || isLoading || isUploading || permissionsBusy}
              style={styles.footerPush}
            />
          )}
          {showSkip ? (
            <TouchableOpacity
              onPress={skipOptionalToTiers}
              style={styles.secondaryFooterButton}
              disabled={isLoading || isUploading}
              accessibilityRole="button"
              accessibilityState={{ disabled: isLoading || isUploading }}
            >
              <Text style={styles.secondaryFooterText}>
                {stepId === 'avatar' && !avatarUrl ? 'Continuer sans portrait' : 'Passer cette étape'}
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
  chrome: { paddingHorizontal: spacing.lg, backgroundColor: colors.brand.page },
  brandRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  brandLabel: { ...typography.label, color: colors.brand.text },
  content: { paddingHorizontal: spacing.lg, flexGrow: 1 },
  stepEmblem: { paddingVertical: spacing.sm, alignSelf: 'flex-start' },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: colors.brand.page,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.brand.line,
  },
  secondaryFooterButton: { minHeight: 44, width: '100%', alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.sm },
  secondaryFooterText: { ...typography.label, color: colors.brand.textSecondary, textAlign: 'center' },
  editLocation: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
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
  welcomeHeader: { marginBottom: spacing.xl, gap: spacing.md },
  welcomeTitle: {
    ...typography.h1,
    color: colors.brand.text,
    textAlign: 'center',
  },
  welcomeSubtitle: {
    ...typography.body,
    color: colors.brand.textSecondary,
    textAlign: 'center',
  },
  stepHeader: {
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  stepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
  },
  backText: {
    ...typography.bodySmall,
    color: colors.brand.text,
    fontWeight: '600',
  },
  progressLabel: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
  progressBar: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  progressStep: {
    flex: 1,
    height: 4,
    backgroundColor: colors.neutral[200],
    borderRadius: 2,
  },
  progressStepActive: {
    backgroundColor: colors.brand.secondary,
  },
  stepContainer: {
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  stepTitle: {
    ...typography.h2,
    letterSpacing: -0.6,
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
  valueCard: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.brand.line,
    alignItems: 'flex-start',
  },
  valueIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(124, 181, 24, 0.14)',
  },
  valueCopy: {
    flex: 1,
    gap: 4,
  },
  valueTitle: {
    ...typography.h6,
    color: colors.brand.text,
  },
  valueBody: {
    ...typography.bodySmall,
    color: colors.brand.textSecondary,
    lineHeight: 20,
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
    ...typography.body,
    lineHeight: 24,
    color: colors.brand.textSecondary,
  },
  meta: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
  info: {
    ...typography.body,
    color: colors.brand.text,
  },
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
  selection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.brand.line,
  },
  selectionCopy: {
    flex: 1,
    gap: 2,
  },
  avatarIntro: { gap: spacing.md },
  avatarIntroCompact: { flexDirection: 'row', alignItems: 'center' },
  avatarIntroCopy: { flex: 1 },
  avatarPreviewWrap: {
    alignSelf: 'center',
    borderRadius: 68,
    padding: spacing.sm,
    marginVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.neutral[300],
  },
  avatarHint: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    textAlign: 'center',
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
