import { CategoryFilterSelector } from '@/components/filters/CategoryFilterSelector';
import { EventDurationSelector, EVENT_DURATION_OPTIONS } from '@/components/filters/EventDurationSelector';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Pressable,
  useWindowDimensions,
  Alert,
  Keyboard,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import Animated, {
  Extrapolate,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Tag, ChevronDown, ChevronRight, Search, Bookmark, Clock } from 'lucide-react-native';
import { CloseIcon, LocationIcon, DateIcon } from '@/components/ui/ActionIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { colors, spacing, borderRadius, typography, shadows } from '@/constants/theme';
import { Motion, createEnterTiming, createExitTiming } from '@/constants/motion';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { getCategoryColor, getCategoryTextColor } from '@/constants/categories';
import type { SearchWhereState } from '@/store/searchStore';
import { useDiscoveryFiltersStore } from '@/store/discoveryFiltersStore';
import { useSavedSearchesStore } from '@/store/savedSearchesStore';
import { MapboxService } from '@/services/mapbox.service';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { useTaxonomyStore } from '@/store/taxonomyStore';
import { SearchCalendar } from './SearchCalendar';
import { SlidingSegmentedControl } from '@/components/ui/SlidingSegmentedControl';
import { UserAvatar } from '@/components/ui/UserAvatar';
import type { DateRangeValue } from '@/types/eventDate.model';
import { useLocationStore } from '@/store';
import { fetchSearchPreviewEvents } from '@/utils/search-preview-events';
import {
  isQueryTimeoutError,
  SEARCH_CRITERIA_TIMEOUT_SUBTITLE,
} from '@/utils/query-timeout';
import { buildSearchSummary } from '@/utils/search-summary';
import {
  hasSearchCriteria as checkSearchCriteria,
  hasSearchPlaceAnchor,
  PROXIMITY_RADIUS_KM,
  resolveEffectiveRadiusKm,
  resolveSearchCenter,
} from '@/utils/search-helpers';
import { CommunityService } from '@/services/community.service';
import type { CommunityMember } from '@/types/community';
import type { SavedSearchSnapshot } from '@/services/saved-searches.service';
import {
  createDefaultDiscoveryCriteria,
  explainEmptyCombination,
  formatWhenDateRange,
  type DiscoveryFilters,
  type DiscoverySurface,
} from '@/utils/discovery-filters';
import {
  filtersForCustomDateRange,
  filtersForSearchTemporalChoice,
  isDefaultDiscoveryTemporal,
  resolveSearchTemporalChoice,
  SEARCH_TEMPORAL_CHOICES,
  type SearchTemporalChoice,
} from '@/utils/search-temporal-choice';
import { resolveDiscoveryTagChips } from '@/constants/discovery-tags';
import { isHiddenDiscoveryTag } from '@/utils/event-card-display';

const dateTabs = [{ value: 'dates', label: 'Dates' }, { value: 'periods', label: 'Périodes' }] as const;
type SectionKey = 'where' | 'when' | 'what';
// Tab icons and the raised central action, above the bottom safe area.
const BOTTOM_BAR_GUTTER = 76;

type ChipTone = {
  inactiveBackgroundColor?: string;
  inactiveTextColor?: string;
  inactiveBorderColor?: string;
  activeBackgroundColor?: string;
  activeTextColor?: string;
  activeBorderColor?: string;
};

interface Props {
  onApply: (filters: DiscoveryFilters) => void;
  placeholder?: string;
  hasLocation: boolean;
  standalone?: boolean;
  compact?: boolean;
  requestOpen?: boolean;
  onOpenHandled?: () => void;
  surface: DiscoverySurface;
  onExpandedChange?: (expanded: boolean) => void;
  enableCommunitySearch?: boolean;
}

export function SearchBar({
  onApply,
  placeholder = 'Rechercher un événement',
  hasLocation,
  standalone = false,
  compact = false,
  requestOpen,
  onOpenHandled,
  surface,
  onExpandedChange,
  enableCommunitySearch = false,
}: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [activeSection, setActiveSection] = useState<SectionKey>('where');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<
    { label: string; latitude: number; longitude: number; city: string; postalCode: string }[]
  >([]);
  const [loading, setLoading] = useState(false);
  // Keep the month list scrollable inside the card, with its actions above the fixed footer.
  const [viewportHeight, setViewportHeight] = useState(0);
  const compactCalendar = viewportHeight > 0 && viewportHeight < 498;
  const calendarHeight = Math.max(136, Math.min(324, viewportHeight - (compactCalendar ? 222 : 296)));
  const contentRef = useRef<ScrollView>(null);
  const [searchCount, setSearchCount] = useState<number | null>(null);
  const [searchCountError, setSearchCountError] = useState<'timeout' | 'error' | false>(false);
  const [countLoading, setCountLoading] = useState(false);
  const [overlayVisible, setOverlayVisible] = useState(standalone);
  const [searchMode, setSearchMode] = useState<'events' | 'members'>('events');
  const [memberQuery, setMemberQuery] = useState('');
  const [memberCity, setMemberCity] = useState('');
  const [memberResults, setMemberResults] = useState<CommunityMember[]>([]);
  const [memberLoading, setMemberLoading] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const barRef = useRef<View | null>(null);
  const reduceMotion = useReduceMotion();
  const activate = (section: SectionKey) => {
    if (section === activeSection) return;
    Keyboard.dismiss();
    setActiveSection(section);
    contentRef.current?.scrollTo({ y: section === 'when' && compactCalendar ? 72 : 0, animated: !reduceMotion });
  };
  const motionPhase = useRef<'idle' | 'opening' | 'open' | 'closing'>('idle');
  const motionGen = useRef(0);
  const onExpandedChangeRef = useRef(onExpandedChange);
  onExpandedChangeRef.current = onExpandedChange;

  useTaxonomy();
  const categories = useTaxonomyStore((s) => s.categories);
  const subcategories = useTaxonomyStore((s) => s.subcategories);
  const taxonomyTags = useTaxonomyStore((s) => s.tags);
  const { currentLocation } = useLocationStore();

  const appliedStatus = useDiscoveryFiltersStore((s) => s.status);
  const appliedWhen = useDiscoveryFiltersStore((s) => s.when);
  const choice = resolveSearchTemporalChoice(appliedStatus, appliedWhen);
  const initialTab = choice && choice !== 'today' ? 'periods' : 'dates';
  const [dateTab, setDateTab] = useState<'dates' | 'periods'>(initialTab);
  const bottomSpace = insets.bottom + (standalone ? 0 : BOTTOM_BAR_GUTTER);
  const appliedPlace = useDiscoveryFiltersStore((s) => s.place);
  const appliedContent = useDiscoveryFiltersStore((s) => s.content);
  const appliedSort = useDiscoveryFiltersStore((s) => s.sort);
  const mapMode = useDiscoveryFiltersStore((s) => s.mapMode);
  const placeHistory = useDiscoveryFiltersStore((s) => s.placeHistory);
  const applySearchCriteria = useDiscoveryFiltersStore((s) => s.applySearchCriteria);
  const addHistory = useDiscoveryFiltersStore((s) => s.addPlaceHistory);
  const removePlaceHistory = useDiscoveryFiltersStore((s) => s.removePlaceHistory);
  const appliedFilters = useMemo<DiscoveryFilters>(
    () => ({
      status: appliedStatus,
      when: appliedWhen,
      place: appliedPlace,
      content: appliedContent,
      sort: appliedSort,
      mapMode,
    }),
    [appliedContent, appliedPlace, appliedSort, appliedStatus, appliedWhen, mapMode]
  );
  const [draftFilters, setDraftFilters] = useState<DiscoveryFilters>(appliedFilters);
  const status = draftFilters.status;
  const when = draftFilters.when;
  const place = draftFilters.place;
  const what = draftFilters.content;
  const sort = draftFilters.sort;

  const where = useMemo<SearchWhereState>(
    () => ({
      history: placeHistory,
      location: place.center
        ? {
            latitude: place.center.latitude,
            longitude: place.center.longitude,
            label: place.label || 'Zone choisie',
            city: place.city,
            postalCode: place.postalCode,
          }
        : undefined,
      radiusKm: place.radiusKm,
    }),
    [place, placeHistory]
  );

  const filters = useMemo<DiscoveryFilters>(
    () => ({ status, when, place, content: what, sort, mapMode }),
    [mapMode, place, sort, status, what, when]
  );

  const setWhere = (payload: Partial<SearchWhereState>) => {
    const next: Partial<typeof place> = {};
    if ('location' in payload) {
      next.center = payload.location
        ? {
            latitude: payload.location.latitude,
            longitude: payload.location.longitude,
          }
        : null;
      next.label = payload.location?.label;
      next.city = payload.location?.city;
      next.postalCode = payload.location?.postalCode;
    }
    if ('radiusKm' in payload) next.radiusKm = payload.radiusKm;
    setDraftFilters((current) => ({
      ...current,
      place: { ...current.place, ...next },
    }));
  };

  const setWhat = (next: Partial<typeof what>) => {
    setDraftFilters((current) => ({
      ...current,
      content: { ...current.content, ...next },
    }));
  };

  const setTemporalChoice = (choice: SearchTemporalChoice) => {
    const next = filtersForSearchTemporalChoice(choice);
    setDraftFilters((current) => ({
      ...current,
      status: next.status,
      when: next.when,
    }));
  };

  const recentSearches = useSavedSearchesStore((s) => s.recent);
  const savedSearches = useSavedSearchesStore((s) => s.saved);
  const hydrateSavedSearches = useSavedSearchesStore((s) => s.hydrate);
  const recordRecentFromCurrent = useSavedSearchesStore((s) => s.recordRecentFromCurrent);
  const saveCurrent = useSavedSearchesStore((s) => s.saveCurrent);
  const applySavedSearch = useSavedSearchesStore((s) => s.applySearch);
  const removeSavedSearch = useSavedSearchesStore((s) => s.removeSearch);
  const isCurrentSaved = useSavedSearchesStore((s) => s.isCurrentSaved);

  useEffect(() => {
    if (!overlayVisible) {
      setDraftFilters(appliedFilters);
    }
  }, [appliedFilters, overlayVisible]);

  useEffect(() => {
    void hydrateSavedSearches();
  }, [hydrateSavedSearches]);

  const taxonomyLabels = useMemo(
    () => ({ categories, subcategories, tags: taxonomyTags }),
    [categories, subcategories, taxonomyTags],
  );

  const tagChips = useMemo(
    () => resolveDiscoveryTagChips(taxonomyTags, isHiddenDiscoveryTag),
    [taxonomyTags],
  );

  const progress = useSharedValue(standalone ? 1 : 0);
  const contentProgress = useSharedValue(standalone ? 1 : 0);
  const fromX = useSharedValue(0);
  const fromY = useSharedValue(0);

  useEffect(() => {
    let cancelled = false;
    if (!query.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    const timeout = setTimeout(async () => {
      const res = await MapboxService.search(query);
      if (!cancelled) {
        setResults(res);
        setLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [query]);

  const handleSelectLocation = (item: typeof results[number]) => {
    setWhere({
      location: {
        latitude: item.latitude,
        longitude: item.longitude,
        label: item.label,
        city: item.city,
        postalCode: item.postalCode,
      },
      radiusKm: where.radiusKm ?? 10,
    });
    setQuery('');
    setResults([]);
    addHistory(item.label);
    activate('when');
  };

  const userCoords = useMemo(() => {
    if (!currentLocation) return null;
    return {
      latitude: currentLocation.coords.latitude,
      longitude: currentLocation.coords.longitude,
    };
  }, [currentLocation]);

  const searchSlice = useMemo(
    () => ({ place, when, content: what }),
    [place, what, when]
  );
  const hasSearchCriteria = useMemo(() => checkSearchCriteria(searchSlice), [searchSlice]);
  const hasActiveDiscoverySearch =
    hasSearchCriteria || !isDefaultDiscoveryTemporal(status, when);
  const effectiveRadiusKm = useMemo(
    () => resolveEffectiveRadiusKm(place, userCoords),
    [place, userCoords]
  );
  const searchCenter = useMemo(
    () => resolveSearchCenter(place, userCoords),
    [place, userCoords]
  );
  const displayedRadiusKm = where.radiusKm ?? effectiveRadiusKm ?? PROXIMITY_RADIUS_KM;

  const summaryText = useMemo(
    () => buildSearchSummary(appliedFilters, categories, subcategories, surface, taxonomyTags),
    [appliedFilters, categories, subcategories, surface, taxonomyTags],
  );

  const combinationError = useMemo(() => explainEmptyCombination(filters), [filters]);

  const sectionSummary = useMemo(() => {
    const whereLabel = searchCenter
      ? `${where.location?.city || where.location?.label || 'À proximité'} · ${displayedRadiusKm} km`
      : 'Choisir un lieu';
    const customWhenLabel = formatWhenDateRange(when, formatDate)?.replace('–', ' – ');
    const temporalChoice = resolveSearchTemporalChoice(status, when);
    const whenLabel =
      customWhenLabel ??
      SEARCH_TEMPORAL_CHOICES.find((item) => item.key === temporalChoice)?.label ??
      'Dates personnalisées';
    const categoryLabel = what.categories.length
      ? categories.find((c) => c.id === what.categories[0])?.label
      : undefined;
    const subcategoryLabel = !categoryLabel && what.subcategories.length
      ? subcategories.find((s) => s.id === what.subcategories[0])?.label
      : undefined;
    const extras: string[] = [];
    if (what.categories.length > 1) extras.push(`+${what.categories.length - 1} cat.`);
    if (what.subcategories.length) extras.push(`${what.subcategories.length} sous-cat.`);
    const selectedTags = what.tags || [];
    const tagLabel =
      selectedTags.length === 1
        ? tagChips.find((chip) => chip.slug === selectedTags[0])?.label ?? '1 tag'
        : selectedTags.length > 1
          ? `${selectedTags.length} tags`
          : null;
    if (tagLabel && (categoryLabel || subcategoryLabel)) extras.push(tagLabel);
    if (what.duration.length) extras.push(EVENT_DURATION_OPTIONS.filter(option => what.duration.includes(option.key)).map(option => option.label).join(' / '));
    const baseWhatLabel = categoryLabel || subcategoryLabel || tagLabel || 'Toutes catégories';
    const whatLabel = extras.length ? `${baseWhatLabel} · ${extras.join(', ')}` : baseWhatLabel;
    return { whereLabel, whenLabel, whatLabel };
  }, [categories, displayedRadiusKm, searchCenter, status, subcategories, tagChips, what, when, where]);

  const rangeValue = useMemo<DateRangeValue>(() => ({
    startDate: when.startDate || null,
    endDate: when.endDate || null,
  }), [when.startDate, when.endDate]);

  const handleRangeChange = useCallback((range: DateRangeValue) => {
    const next = filtersForCustomDateRange(range);
    setDraftFilters((current) => ({
      ...current,
      status: next.status,
      when: next.when,
    }));
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (searchMode !== 'events') {
      setSearchCount(null);
      setSearchCountError(false);
      setCountLoading(false);
      return;
    }
    if (!hasSearchCriteria || combinationError || !searchCenter) {
      setSearchCount(null);
      setSearchCountError(false);
      setCountLoading(false);
      return;
    }

    setSearchCountError(false);
    setCountLoading(true);
    const timeout = setTimeout(async () => {
      try {
        const filteredEvents = await fetchSearchPreviewEvents(
          filters,
          { searchCenter, effectiveRadiusKm, userCoords }
        );
        if (!cancelled) {
          setSearchCount(filteredEvents.length);
          setSearchCountError(false);
        }
      } catch (error) {
        if (!cancelled) {
          setSearchCount(null);
          setSearchCountError(isQueryTimeoutError(error) ? 'timeout' : 'error');
        }
      } finally {
        if (!cancelled) {
          setCountLoading(false);
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [combinationError, effectiveRadiusKm, filters, hasSearchCriteria, searchCenter, searchMode, userCoords]);

  useEffect(() => {
    let cancelled = false;
    if (searchMode !== 'members') {
      setMemberResults([]);
      setMemberLoading(false);
      return;
    }
    const hasQuery = !!memberQuery.trim() || !!memberCity.trim();
    if (!hasQuery) {
      setMemberResults([]);
      return;
    }
    setMemberLoading(true);
    const timeout = setTimeout(async () => {
      try {
        const res = await CommunityService.searchMembers({
          query: memberQuery.trim(),
          city: memberCity.trim(),
          limit: 12,
        });
        if (!cancelled) {
          setMemberResults(res);
        }
      } catch {
        if (!cancelled) {
          setMemberResults([]);
        }
      } finally {
        if (!cancelled) {
          setMemberLoading(false);
        }
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [memberCity, memberQuery, searchMode]);

  const countLabel = countLoading
    ? 'Recherche...'
    : searchCountError === 'timeout'
      ? 'Affiner la recherche'
    : searchCountError
      ? 'Affiner la recherche'
    : searchCount !== null
      ? searchCount === 1 ? 'Voir l’événement' : `Voir les ${searchCount} événements`
      : 'Rechercher';

  const markOpen = useCallback(() => {
    if (motionPhase.current === 'opening') motionPhase.current = 'open';
  }, []);

  const hideOverlay = useCallback(() => {
    motionPhase.current = 'idle';
    setOverlayVisible(false);
    onExpandedChangeRef.current?.(false);
  }, []);

  const openExpanded = () => {
    if (!barRef.current) return;
    if (motionPhase.current === 'opening' || motionPhase.current === 'open') return;
    motionPhase.current = 'opening';
    setActiveSection('where');
    setDateTab(initialTab);
    const gen = ++motionGen.current;
    setDraftFilters(appliedFilters);
    setSearchCountError(false);
    (barRef.current as any).measureInWindow((x: number, y: number) => {
      if (gen !== motionGen.current) return;
      fromX.value = x;
      fromY.value = y;
      cancelAnimation(progress);
      cancelAnimation(contentProgress);
      progress.value = 0;
      contentProgress.value = 0;
      setOverlayVisible(true);
      onExpandedChangeRef.current?.(true);
      if (reduceMotion) {
        progress.value = 1;
        contentProgress.value = 1;
        motionPhase.current = 'open';
        return;
      }
      requestAnimationFrame(() => {
        if (gen !== motionGen.current) return;
        progress.value = withTiming(1, createEnterTiming(Motion.duration.slow), (finished) => {
          if (finished) runOnJS(markOpen)();
        });
        contentProgress.value = withDelay(
          Motion.stagger.content,
          withTiming(1, createEnterTiming(Motion.duration.normal))
        );
      });
    });
  };

  // The home shortcut opens the same editor as a tap on the search tab.
  const handled = useRef(false);
  useEffect(() => {
    if (!requestOpen) {
      handled.current = false;
      return;
    }
    if (handled.current || !barRef.current) return;
    handled.current = true;
    openExpanded();
    onOpenHandled?.();
  });

  const closeExpanded = () => {
    if (standalone) {
      Keyboard.dismiss();
      onExpandedChangeRef.current?.(false);
      return;
    }
    if (motionPhase.current === 'idle' || motionPhase.current === 'closing') return;
    motionPhase.current = 'closing';
    motionGen.current += 1;
    Keyboard.dismiss();
    if (reduceMotion) {
      cancelAnimation(progress);
      cancelAnimation(contentProgress);
      progress.value = 0;
      contentProgress.value = 0;
      hideOverlay();
      return;
    }
    cancelAnimation(progress);
    cancelAnimation(contentProgress);
    const exit = createExitTiming(Motion.duration.normal);
    contentProgress.value = withTiming(0, exit);
    progress.value = withTiming(0, exit, (finished) => {
      if (finished) runOnJS(hideOverlay)();
    });
  };

  const currentIsSaved = isCurrentSaved(taxonomyLabels, surface, filters);

  const applySnapshot = (item: SavedSearchSnapshot) => {
    const committed = applySavedSearch(item.id, surface);
    if (!committed) return;
    if (!hasSearchPlaceAnchor(committed.place, userCoords)) {
      Toast.show({
        type: 'error',
        text1: 'Lieu requis',
        text2: 'Choisissez un lieu avant de relancer cette recherche.',
      });
      return;
    }
    closeExpanded();
    onApply(committed);
  };

  const confirmRemove = (item: SavedSearchSnapshot) => {
    Alert.alert('Supprimer', `Retirer « ${item.title} » ?`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          void removeSavedSearch(item.id);
        },
      },
    ]);
  };

  const handleSaveCurrent = () => {
    if (!hasActiveDiscoverySearch) return;
    const defaultTitle = buildSearchSummary(filters, categories, subcategories, surface, taxonomyTags);

    const doSave = async (title?: string) => {
      await saveCurrent(taxonomyLabels, surface, title || defaultTitle, filters);
      Toast.show({ type: 'success', text1: 'Recherche enregistrée' });
    };

    if (Platform.OS === 'ios') {
      Alert.prompt(
        'Enregistrer la recherche',
        'Choisissez un nom (optionnel).',
        [
          { text: 'Annuler', style: 'cancel' },
          {
            text: 'Enregistrer',
            onPress: (value?: string) => {
              void doSave(value?.trim() || defaultTitle);
            },
          },
        ],
        'plain-text',
        defaultTitle,
      );
      return;
    }

    Alert.alert('Enregistrer la recherche', defaultTitle, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Enregistrer',
        onPress: () => {
          void doSave(defaultTitle);
        },
      },
    ]);
  };

  const handleApplySearch = () => {
    if (!searchCenter) {
      Toast.show({
        type: 'error',
        text1: 'Lieu requis',
        text2: 'Choisissez un lieu, ou activez la localisation pour chercher à proximité.',
      });
      return;
    }
    if (combinationError) {
      Toast.show({ type: 'error', text1: 'Filtres incompatibles', text2: combinationError });
      return;
    }
    const committed = applySearchCriteria(
      { when, place, content: what },
      { status, surface, sort: sort[surface], applied: hasActiveDiscoverySearch }
    );
    void recordRecentFromCurrent(taxonomyLabels, surface, committed);
    closeExpanded();
    onApply(committed);
  };

  const resetDraftSearch = () => {
    setDateTab('dates');
    activate('where');
    const defaults = createDefaultDiscoveryCriteria();
    setDraftFilters((current) => ({
      ...current,
      status: defaults.status,
      when: defaults.when,
      place: defaults.place,
      content: defaults.content,
    }));
  };

  const barAnimatedStyle = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
  }));

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.45, 1], [0, 1, 1], Extrapolate.CLAMP),
  }));

  const overlayBoundsStyle = useAnimatedStyle(() => ({
    left: -fromX.value,
    top: -fromY.value,
    width: screenWidth,
    height: screenHeight,
  }));

  const containerStyle = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      left: -fromX.value,
      top: -fromY.value,
      width: screenWidth,
      height: screenHeight,
      borderRadius: interpolate(p, [0, 1], [24, 0], Extrapolate.CLAMP),
      opacity: interpolate(p, [0, 0.28, 1], [0, 1, 1], Extrapolate.CLAMP),
      transform: [
        { translateY: interpolate(p, [0, 1], [40, 0], Extrapolate.CLAMP) },
      ],
    };
  });

  const sectionStyle0 = useAnimatedStyle(() => {
    const start = 0.08;
    const opacity = interpolate(contentProgress.value, [start, 1], [0, 1], Extrapolate.CLAMP);
    const translateY = interpolate(
      contentProgress.value,
      [start, 1],
      [Motion.distance.contentEnterY, 0],
      Extrapolate.CLAMP
    );
    return {
      opacity,
      transform: [{ translateY }],
    };
  });

  const sectionStyle1 = useAnimatedStyle(() => {
    const start = 0.18;
    const opacity = interpolate(contentProgress.value, [start, 1], [0, 1], Extrapolate.CLAMP);
    const translateY = interpolate(
      contentProgress.value,
      [start, 1],
      [Motion.distance.contentEnterY, 0],
      Extrapolate.CLAMP
    );
    return {
      opacity,
      transform: [{ translateY }],
    };
  });

  const sectionStyle2 = useAnimatedStyle(() => {
    const start = 0.28;
    const opacity = interpolate(contentProgress.value, [start, 1], [0, 1], Extrapolate.CLAMP);
    const translateY = interpolate(
      contentProgress.value,
      [start, 1],
      [Motion.distance.contentEnterY, 0],
      Extrapolate.CLAMP
    );
    return {
      opacity,
      transform: [{ translateY }],
    };
  });

  const isMembersSearch = enableCommunitySearch && searchMode === 'members';
  const collapsedLabel = isMembersSearch
    ? 'Rechercher un membre'
    : summaryText || placeholder;

  return (
    <View style={standalone ? styles.standalone : styles.wrapper} onAccessibilityEscape={closeExpanded}>
      {!standalone && <Animated.View collapsable={false} style={[styles.collapsedRow, barAnimatedStyle]} ref={barRef}>
        <Pressable
          style={[styles.searchPill, compact && styles.compactPill]}
          accessibilityRole="button"
          accessibilityLabel={isMembersSearch ? collapsedLabel : summaryText || 'Rechercher un événement'}
          onPress={openExpanded}
        >
          <Search size={18} color={colors.brand.textSecondary} />
          <Text
            style={[styles.searchText, compact && styles.compactText, !isMembersSearch && summaryText ? styles.searchTextActive : null]}
            numberOfLines={1}
          >
            {collapsedLabel}
          </Text>
        </Pressable>
      </Animated.View>}

      {overlayVisible && (
        <Animated.View pointerEvents="auto" style={styles.overlayRoot}>
          <Animated.View
            pointerEvents="none"
            style={[styles.backdrop, overlayStyle, overlayBoundsStyle]}
          />
          <Animated.View style={[styles.backdropPressable, overlayBoundsStyle]}>
            <Pressable
              accessible={false}
              onPress={closeExpanded}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          <Animated.View style={[styles.expandedContainer, containerStyle]} pointerEvents="box-none">
            <View style={[styles.expandedHeader, { paddingTop: insets.top + spacing.xs }]}>
              <View>
                <Text style={styles.expandedTitle}>
                  {searchMode === 'members' ? 'Rechercher un membre' : 'Rechercher un événement'}
                </Text>
                {enableCommunitySearch && (
                  <View style={styles.modeSwitch}>
                    <TouchableOpacity
                      style={[styles.modePill, searchMode === 'events' && styles.modePillActive]}
                      onPress={() => setSearchMode('events')}
                    >
                      <Text style={[styles.modeText, searchMode === 'events' && styles.modeTextActive]}>
                        Événements
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.modePill, searchMode === 'members' && styles.modePillActive]}
                      onPress={() => setSearchMode('members')}
                    >
                      <Text style={[styles.modeText, searchMode === 'members' && styles.modeTextActive]}>
                        Membres
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Fermer la recherche" style={styles.closeBtn} onPress={closeExpanded}>
                <CloseIcon size={20} color={colors.brand.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              ref={contentRef}
              onLayout={({ nativeEvent }) => setViewportHeight(Math.round(nativeEvent.layout.height))}
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets
              nestedScrollEnabled
              style={styles.contentScroll}
              contentContainerStyle={[
                styles.content,
                { paddingBottom: bottomSpace },
              ]}
            >
              {searchMode === 'members' ? (
                <View style={styles.memberPanel}>
                  <Text style={styles.memberLabel}>Nom</Text>
                  <TextInput
                    placeholder="Rechercher un membre"
                    placeholderTextColor={colors.neutral[600]}
                    value={memberQuery}
                    onChangeText={setMemberQuery}
                    style={styles.inputFramed}
                  />
                  <Text style={styles.memberLabel}>Ville</Text>
                  <TextInput
                    placeholder="Ville"
                    placeholderTextColor={colors.neutral[600]}
                    value={memberCity}
                    onChangeText={setMemberCity}
                    style={styles.inputFramed}
                    autoCorrect={false}
                    spellCheck={false}
                    autoCapitalize="none"
                  />

                  {memberLoading ? <Text style={styles.meta}>Recherche...</Text> : null}
                  {!memberLoading && (memberQuery.trim() || memberCity.trim()) && memberResults.length === 0 ? (
                    <Text style={styles.meta}>Aucun membre trouvé</Text>
                  ) : null}

                  {memberResults.map((member) => (
                    <TouchableOpacity
                      key={member.user_id}
                      style={styles.memberResult}
                      onPress={() => {
                        closeExpanded();
                        router.push(`/community/${member.user_id}` as any);
                      }}
                    >
                      <UserAvatar uri={member.avatar_url} name={member.display_name} size={40} fallback="empty" />
                      <View style={styles.memberMeta}>
                        <Text style={styles.memberName}>{member.display_name}</Text>
                        <Text style={styles.memberCity}>{member.city || 'Ville inconnue'}</Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : (
                <>
                  <Animated.View style={sectionStyle0}>
                    <SectionCard
                      title="Où"
                      summary={sectionSummary.whereLabel}
                      active={activeSection === 'where'}
                      icon={<LocationIcon size={18} color={colors.brand.textSecondary} />}
                      onPress={() => activate('where')}
                    >
                      <Text style={styles.sectionLabel}>Ville, adresse ou lieu</Text>
                      <TextInput
                        placeholder="Ex: Metz, 12 rue des Jardins…"
                        placeholderTextColor={colors.neutral[600]}
                        value={query}
                        onChangeText={setQuery}
                        style={styles.inputFramed}
                        accessibilityLabel="Ville, adresse ou lieu"
                        autoCorrect={false}
                        spellCheck={false}
                        autoCapitalize="none"
                      />
                      <View style={styles.row}>
                        <Chip
                          label="À proximité"
                          active={where.radiusKm !== undefined && !where.location}
                          onPress={() => {
                            if (!hasLocation) return;
                            const isActive = where.radiusKm !== undefined && !where.location;
                            setWhere({
                              location: undefined,
                              radiusKm: isActive ? undefined : PROXIMITY_RADIUS_KM,
                            });
                            if (!isActive) activate('when');
                          }}
                        />
                        {where.location?.label && (
                          <Chip
                            label={`${where.location.label} ✕`}
                            active
                            onPress={() => setWhere({ location: undefined })}
                          />
                        )}
                      </View>
                      {!hasLocation ? (
                        <Text style={styles.meta}>Activez la localisation pour rechercher à proximité.</Text>
                      ) : null}
                      {(where.location || where.radiusKm !== undefined) && (
                        <View style={styles.sliderRow}>
                          <Text style={styles.meta}>Dans un rayon de {displayedRadiusKm} km</Text>
                          <View style={styles.counterControls}>
                            <TouchableOpacity
                              style={styles.counterBtn}
                              onPress={() =>
                                setWhere({
                                  radiusKm: Math.max(5, (where.radiusKm ?? displayedRadiusKm) - 5),
                                })
                              }
                            >
                              <Text style={styles.counterBtnText}>-</Text>
                            </TouchableOpacity>
                            <Text style={styles.counterValue}>{displayedRadiusKm}</Text>
                            <TouchableOpacity
                              style={styles.counterBtn}
                              onPress={() =>
                                setWhere({
                                  radiusKm: Math.min(50, (where.radiusKm ?? displayedRadiusKm) + 5),
                                })
                              }
                            >
                              <Text style={styles.counterBtnText}>+</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      )}
                      {loading && <Text style={styles.meta}>Recherche...</Text>}
                      {!loading && query.trim() && results.length === 0 ? (
                        <Text style={styles.meta}>Aucun lieu trouvé — vérifiez l&apos;orthographe.</Text>
                      ) : null}
                      {results.map((item) => (
                        <TouchableOpacity
                          key={`${item.latitude}-${item.longitude}-${item.label}`}
                          style={styles.result}
                          onPress={() => handleSelectLocation(item)}
                        >
                          <LocationIcon size={16} color={colors.brand.secondary} />
                          <Text style={styles.resultText}>{item.label}</Text>
                        </TouchableOpacity>
                      ))}
                      {!query.trim() &&
                      (recentSearches.length > 0 || savedSearches.length > 0 || where.history.length > 0) ? (
                        <View style={styles.history}>
                          <TouchableOpacity
                            style={styles.historyToggle}
                            onPress={() => setHistoryOpen((open) => !open)}
                            accessibilityRole="button"
                            accessibilityState={{ expanded: historyOpen }}
                            accessibilityLabel={historyOpen ? 'Masquer l’historique' : 'Afficher l’historique'}
                          >
                            <Text style={styles.historyToggleLabel}>Historique</Text>
                            <View style={{ transform: [{ rotate: historyOpen ? '180deg' : '0deg' }] }}>
                              <ChevronDown size={18} color={colors.brand.textSecondary} />
                            </View>
                          </TouchableOpacity>
                          {historyOpen ? (
                            <>
                              {savedSearches.length > 0 ? (
                                <>
                                  <Text style={styles.meta}>Enregistrées</Text>
                                  {savedSearches.map((item) => (
                                    <View key={item.id} style={styles.savedRow}>
                                      <TouchableOpacity
                                        style={styles.savedRowMain}
                                        onPress={() => applySnapshot(item)}
                                        onLongPress={() => confirmRemove(item)}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Appliquer ${item.title}`}
                                      >
                                        <Bookmark size={16} color={colors.brand.secondary} />
                                        <Text style={styles.resultText} numberOfLines={2}>
                                          {item.title}
                                        </Text>
                                      </TouchableOpacity>
                                      <TouchableOpacity
                                        style={styles.historyRemoveButton}
                                        onPress={() => confirmRemove(item)}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Supprimer ${item.title}`}
                                      >
                                        <CloseIcon size={16} color={colors.brand.textSecondary} />
                                      </TouchableOpacity>
                                    </View>
                                  ))}
                                </>
                              ) : null}
                              {recentSearches.length > 0 ? (
                                <>
                                  <Text style={[styles.meta, savedSearches.length > 0 && styles.metaSpaced]}>
                                    Récents
                                  </Text>
                                  {recentSearches.map((item) => (
                                    <View key={item.id} style={styles.savedRow}>
                                      <TouchableOpacity
                                        style={styles.savedRowMain}
                                        onPress={() => applySnapshot(item)}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Appliquer ${item.title}`}
                                      >
                                        <Clock size={16} color={colors.brand.textSecondary} />
                                        <Text style={styles.resultText} numberOfLines={2}>
                                          {item.title}
                                        </Text>
                                      </TouchableOpacity>
                                      <TouchableOpacity
                                        style={styles.historyRemoveButton}
                                        onPress={() => void removeSavedSearch(item.id)}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Supprimer ${item.title}`}
                                      >
                                        <CloseIcon size={16} color={colors.brand.textSecondary} />
                                      </TouchableOpacity>
                                    </View>
                                  ))}
                                </>
                              ) : null}
                              {where.history.length > 0 && recentSearches.length === 0 ? (
                                <>
                                  <Text style={[styles.meta, savedSearches.length > 0 && styles.metaSpaced]}>
                                    Lieux récents
                                  </Text>
                                  {where.history.map((h) => (
                                    <View key={h} style={styles.savedRow}>
                                      <TouchableOpacity
                                        style={styles.savedRowMain}
                                        onPress={() => {
                                          setWhere({ location: undefined });
                                          setQuery(h);
                                        }}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Rechercher ${h}`}
                                      >
                                        <Clock size={16} color={colors.brand.textSecondary} />
                                        <Text style={styles.resultText}>{h}</Text>
                                      </TouchableOpacity>
                                      <TouchableOpacity
                                        style={styles.historyRemoveButton}
                                        onPress={() => removePlaceHistory(h)}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Supprimer ${h}`}
                                      >
                                        <CloseIcon size={16} color={colors.brand.textSecondary} />
                                      </TouchableOpacity>
                                    </View>
                                  ))}
                                </>
                              ) : null}
                            </>
                          ) : null}
                        </View>
                      ) : null}
                    </SectionCard>
                  </Animated.View>

                  <Animated.View style={sectionStyle1}>
                    <SectionCard
                      title="Quand"
                      summary={sectionSummary.whenLabel}
                      active={activeSection === 'when'}
                      icon={<DateIcon size={18} color={colors.brand.textSecondary} />}
                      onPress={() => activate('when')}
                    >
                      <SlidingSegmentedControl
                        options={dateTabs}
                        value={dateTab}
                        onChange={setDateTab}
                        accessibilityLabel="Choix de la période"
                      />
                      {dateTab === 'dates' ? (
                        <SearchCalendar
                          value={rangeValue}
                          onChange={handleRangeChange}
                          height={calendarHeight}
                        />
                      ) : (
                        <View style={styles.row}>
                          {SEARCH_TEMPORAL_CHOICES.map((choice) => (
                            <Chip
                              key={choice.key}
                              label={choice.label}
                              active={resolveSearchTemporalChoice(status, when) === choice.key}
                              onPress={() => {
                                setTemporalChoice(choice.key);
                                activate('what');
                              }}
                            />
                          ))}
                        </View>
                      )}
                      <View style={styles.dateActions}>
                        <Pressable accessibilityRole="button" accessibilityLabel="Réinitialiser les dates"
                          onPress={() => setTemporalChoice('today')} style={styles.dateReset}>
                          <Text style={styles.dateSummary}>{sectionSummary.whenLabel}</Text>
                          <Text style={styles.dateClear}>Réinitialiser</Text>
                        </Pressable>
                        <Pressable accessibilityRole="button" onPress={() => activate('what')} style={styles.next}>
                          <Text style={styles.nextText}>Suivant</Text>
                          <ChevronRight size={16} color={colors.brand.surface} />
                        </Pressable>
                      </View>
                    </SectionCard>
                  </Animated.View>

                  <Animated.View style={sectionStyle2}>
                    <SectionCard
                      title="Quoi"
                      summary={sectionSummary.whatLabel}
                      active={activeSection === 'what'}
                      icon={<Tag size={18} color={colors.brand.textSecondary} />}
                      onPress={() => activate('what')}
                    >
                      <Text style={styles.sectionLabel}>Nom de l&apos;événement</Text>
                      <TextInput
                        placeholder="Ex: marché, concert, expo"
                        placeholderTextColor={colors.neutral[600]}
                        value={what.query || ''}
                        onChangeText={(value) => setWhat({ query: value })}
                        style={styles.inputFramed}
                        accessibilityLabel="Nom de l'événement"
                        autoCorrect={false}
                        returnKeyType="search"
                      />
                      <EventDurationSelector values={what.duration} onChange={duration => setWhat({ duration })} testID="search-duration" />
                      <CategoryFilterSelector categories={categories} values={what.categories} testID="search-categories"
                        onChange={next => setWhat({ categories: next, subcategories: what.subcategories.filter(id => {
                          const sub = subcategories.find(item => item.id === id);
                          return sub ? next.includes(sub.category_id) : false;
                        }) })} />
                      {what.categories.length > 0 && (
                        <>
                          <Text style={[styles.sectionLabel, { marginTop: spacing.md }]}>Sous-catégories</Text>
                          <View style={styles.rowWrap}>
                            {subcategories
                              .filter((sub) => what.categories.includes(sub.category_id))
                              .map((sub) => {
                                const categoryColor = getCategoryColor(sub.category_id);
                                const categoryTextColor = getCategoryTextColor(sub.category_id);
                                return (
                                  <Chip
                                    key={sub.id}
                                    label={sub.label}
                                    active={what.subcategories.includes(sub.id)}
                                    tone={{
                                      inactiveBackgroundColor: withAlpha(categoryColor, '1A'),
                                      inactiveBorderColor: withAlpha(categoryColor, '33'),
                                      inactiveTextColor: categoryColor,
                                      activeBackgroundColor: categoryColor,
                                      activeBorderColor: categoryColor,
                                      activeTextColor: categoryTextColor,
                                    }}
                                    onPress={() => {
                                      const exists = what.subcategories.includes(sub.id);
                                      const next = exists
                                        ? what.subcategories.filter((s) => s !== sub.id)
                                        : [...what.subcategories, sub.id];
                                      setWhat({ subcategories: next });
                                    }}
                                  />
                                );
                              })}
                          </View>
                        </>
                      )}
                      <Text style={styles.sectionLabel}>Tags</Text>
                      <View style={styles.rowWrap}>
                        {tagChips.map((chip) => {
                          const active = (what.tags || []).includes(chip.slug);
                          return (
                            <Chip
                              key={chip.slug}
                              label={chip.label}
                              active={active}
                              onPress={() => {
                                const selected = what.tags || [];
                                const next = active
                                  ? selected.filter((tag) => tag !== chip.slug)
                                  : [...selected, chip.slug];
                                setWhat({ tags: next });
                              }}
                            />
                          );
                        })}
                      </View>
                    </SectionCard>
                  </Animated.View>
                </>
              )}
            </ScrollView>

            {searchMode === 'events' ? (
              <View style={{ marginBottom: bottomSpace }}>
                {!searchCenter ? (
                  <Text style={styles.zeroHint}>
                    Choisissez un lieu, ou activez la localisation pour chercher à proximité.
                  </Text>
                ) : null}
                {searchCenter && searchCount === 0 && !countLoading && hasSearchCriteria ? (
                  <Text style={styles.zeroHint}>
                    Aucun résultat — élargissez le rayon, changez la période ou retirez des filtres.
                  </Text>
                ) : null}
                {combinationError ? (
                  <Text style={styles.zeroHint}>{combinationError}</Text>
                ) : searchCountError === 'timeout' ? (
                  <Text style={styles.zeroHint}>{SEARCH_CRITERIA_TIMEOUT_SUBTITLE}</Text>
                ) : searchCountError ? (
                  <Text style={styles.zeroHint}>
                    Trop de résultats correspondent. Affinez le lieu, les dates ou les mots-clés.
                  </Text>
                ) : null}
                <View style={styles.footer}>
                  <View style={styles.footerLeft}>
                    <TouchableOpacity onPress={resetDraftSearch}>
                      <Text style={styles.resetText}>Tout effacer</Text>
                    </TouchableOpacity>
                    {hasActiveDiscoverySearch ? (
                      <TouchableOpacity
                        style={styles.saveBtn}
                        onPress={handleSaveCurrent}
                        accessibilityRole="button"
                        accessibilityLabel={
                          currentIsSaved ? 'Recherche déjà enregistrée' : 'Enregistrer la recherche'
                        }
                      >
                        <Bookmark
                          size={14}
                          color={currentIsSaved ? colors.brand.secondary : colors.brand.textSecondary}
                          fill={currentIsSaved ? colors.brand.secondary : 'transparent'}
                        />
                        <Text
                          style={[
                            styles.saveText,
                            currentIsSaved && styles.saveTextActive,
                          ]}
                        >
                          {currentIsSaved ? 'Enregistrée' : 'Enregistrer'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  <TouchableOpacity
                    style={[styles.primaryBtn, !searchCenter && styles.primaryBtnDisabled]}
                    onPress={handleApplySearch}
                    disabled={!searchCenter}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: !searchCenter }}
                    accessibilityLabel={searchCenter ? countLabel : 'Choisir un lieu'}
                  >
                    <Text style={styles.primaryText}>
                      {searchCenter ? countLabel : 'Choisir un lieu'}
                    </Text>
                    <ChevronRight size={16} color={colors.brand.primary} />
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={[styles.footer, { marginBottom: bottomSpace }]}>
                <TouchableOpacity
                  onPress={() => {
                    setMemberQuery('');
                    setMemberCity('');
                    setMemberResults([]);
                  }}
                >
                  <Text style={styles.resetText}>Tout effacer</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.primaryBtn} onPress={closeExpanded}>
                  <Text style={styles.primaryText}>Fermer</Text>
                  <ChevronRight size={16} color={colors.brand.primary} />
                </TouchableOpacity>
              </View>
            )}
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
}

const Chip = ({
  label,
  active,
  onPress,
  tone,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
  tone?: ChipTone;
}) => {
  const isActive = !!active;
  return (
    <TouchableOpacity
      style={[
        styles.chip,
        active && styles.chipActive,
        tone?.inactiveBackgroundColor ? { backgroundColor: tone.inactiveBackgroundColor } : null,
        tone?.inactiveBorderColor ? { borderColor: tone.inactiveBorderColor, borderWidth: 1 } : null,
        isActive && tone?.activeBackgroundColor ? { backgroundColor: tone.activeBackgroundColor } : null,
        isActive && tone?.activeBorderColor ? { borderColor: tone.activeBorderColor, borderWidth: 1 } : null,
      ]}
      onPress={onPress}
    >
      <Text
        style={[
          styles.chipText,
          active && styles.chipTextActive,
          tone?.inactiveTextColor ? { color: tone.inactiveTextColor } : null,
          isActive && tone?.activeTextColor ? { color: tone.activeTextColor } : null,
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
};

const SectionCard: React.FC<{
  title: string;
  summary?: string;
  active?: boolean;
  icon?: React.ReactNode;
  onPress: () => void;
  children: React.ReactNode;
}> = ({ title, summary, active, icon, onPress, children }) => {
  const reduceMotion = useReduceMotion();
  const progress = useSharedValue(active ? 1 : 0);
  const contentHeight = useSharedValue(0);
  const contentHeightRef = useRef(0);
  const [measured, setMeasured] = useState(false);

  useEffect(() => {
    const next = active ? 1 : 0;
    progress.value = reduceMotion ? next : withSpring(next, Motion.spring.inertial);
  }, [active, progress, reduceMotion]);

  const titleStyle = useAnimatedStyle(() => ({
    fontSize: 16 + 7 * progress.value,
  }));

  const bodyStyle = useAnimatedStyle(() => {
    const opacity = interpolate(progress.value, [0.12, 0.88], [0, 1], Extrapolate.CLAMP);
    if (contentHeight.value <= 0) {
      return progress.value === 0 ? { height: 0, opacity: 0 } : { opacity: 1 };
    }
    return {
      height: contentHeight.value * progress.value,
      opacity,
    };
  });

  const summaryStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.4], [1, 0], Extrapolate.CLAMP),
  }));

  return (
    <View style={[styles.card, active && styles.cardActive]}>
      <TouchableOpacity style={styles.cardHeader} onPress={onPress} accessibilityRole="button" accessibilityState={{ expanded: !!active }}>
        <View style={styles.cardTitleRow}>
          {icon}
          <Animated.Text style={[styles.cardTitle, titleStyle]}>{title}</Animated.Text>
        </View>
        {summary ? (
          <Animated.Text style={[styles.cardSummary, summaryStyle]} numberOfLines={1}>
            {summary}
          </Animated.Text>
        ) : null}
      </TouchableOpacity>
      <Animated.View style={[styles.cardBody, bodyStyle]} accessibilityElementsHidden={!active}
        importantForAccessibility={active ? 'auto' : 'no-hide-descendants'} pointerEvents={active ? 'auto' : 'none'}>
        <View
          style={[styles.cardContent, (measured || !active) && styles.cardContentFloating]}
          onLayout={(event) => {
            const next = event.nativeEvent.layout.height;
            if (next <= 0 || Math.abs(next - contentHeightRef.current) <= 0.5) return;
            contentHeightRef.current = next;
            contentHeight.value = measured && active && !reduceMotion
              ? withTiming(next, createEnterTiming())
              : next;
            if (!measured) setMeasured(true);
          }}
        >
          {children}
        </View>
      </Animated.View>
    </View>
  );
};

const formatDate = (value: string | Date) => {
  const date = typeof value === 'string' ? new Date(value.length === 10 ? value + 'T12:00:00' : value) : value;
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
};

const withAlpha = (hexColor: string, alphaHex: string) => `${hexColor}${alphaHex}`;

const styles = StyleSheet.create({
  standalone: { flex: 1, backgroundColor: colors.brand.page },
  wrapper: {
    width: '100%',
    position: 'relative',
    overflow: 'visible',
  },
  collapsedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    justifyContent: 'center',
  },
  searchPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: colors.brand.surface,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 4,
  },
  compactPill: { minHeight: 44, paddingHorizontal: spacing.sm },
  compactText: { ...typography.label, marginLeft: spacing.xs },
  searchText: {
    marginLeft: spacing.sm,
    color: colors.brand.textSecondary,
    ...typography.body,
    flex: 1,
  },
  searchTextActive: {
    color: colors.brand.text,
    fontWeight: '600',
  },
  overlayRoot: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    overflow: 'visible',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  backdropPressable: {
    ...StyleSheet.absoluteFillObject,
  },
  expandedContainer: {
    position: 'absolute',
    backgroundColor: colors.brand.page,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 10,
    overflow: 'hidden',
  },
  expandedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  expandedTitle: {
    ...typography.subtitle,
    color: colors.brand.text,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 24,
    backgroundColor: colors.brand.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  modeSwitch: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  modePill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  modePillActive: {
    backgroundColor: colors.brand.secondary,
    borderColor: colors.brand.secondary,
  },
  modeText: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    fontWeight: '600',
  },
  modeTextActive: {
    color: colors.brand.primary,
  },
  content: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl,
  },
  contentScroll: {
    flex: 1,
  },
  card: {
    ...shadows.sm,
    borderRadius: 24,
    backgroundColor: colors.brand.surface,
    marginBottom: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.brand.line,
  },
  cardActive: { ...shadows.md },
  cardHeader: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  cardTitle: {
    ...typography.bodyBold,
    lineHeight: 32,
    color: colors.brand.text,
  },
  cardSummary: {
    ...typography.bodySmall,
    color: colors.brand.textSecondary,
    flexShrink: 1,
    marginLeft: spacing.sm,
    textAlign: 'right',
  },
  cardBody: {
    overflow: 'hidden',
  },
  cardContent: {
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  cardContentFloating: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    color: colors.brand.text,
    ...typography.body,
  },
  inputFramed: {
    backgroundColor: colors.brand.surfaceMuted,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    textAlignVertical: 'center',
    minHeight: 48,
    borderWidth: 1.5,
    borderColor: colors.primary[200],
    color: colors.brand.ink,
    // A fixed line height clips descenders in iOS single-line inputs.
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  rowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  chipActive: {
    backgroundColor: colors.brand.secondary,
    borderWidth: 1,
    borderColor: colors.brand.secondary,
  },
  chipText: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
  chipTextActive: {
    color: colors.brand.primary,
    fontWeight: '700',
  },
  sliderRow: {
    width: '100%',
  },
  meta: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  resultText: {
    ...typography.body,
    color: colors.brand.text,
    flex: 1,
  },
  memberPanel: {
    gap: spacing.sm,
  },
  memberLabel: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
  memberResult: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  memberAvatar: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.full,
    backgroundColor: colors.brand.surface,
  },
  memberAvatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  memberMeta: {
    flex: 1,
  },
  memberName: {
    ...typography.body,
    color: colors.brand.text,
    fontWeight: '600',
  },
  memberCity: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
  dateActions: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.brand.line, paddingTop: 8,
  },
  dateReset: { flex: 1, minHeight: 44, justifyContent: 'center' },
  dateSummary: { ...typography.h6, fontSize: 14, color: colors.brand.ink },
  dateClear: { ...typography.caption, color: colors.brand.textSecondary, textDecorationLine: 'underline' },
  next: {
    flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: 14,
    gap: 4, borderRadius: 22, backgroundColor: colors.brand.ink,
  },
  nextText: { ...typography.h6, fontSize: 14, color: colors.brand.surface },
  counterControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  counterBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  counterBtnText: {
    ...typography.body,
    color: colors.brand.text,
  },
  counterValue: {
    ...typography.body,
    color: colors.brand.text,
    minWidth: 20,
    textAlign: 'center',
  },
  sectionLabel: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
  history: {
    marginTop: spacing.sm,
    gap: spacing.xs,
  },
  historyToggle: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  historyToggleLabel: {
    ...typography.label,
    color: colors.brand.text,
  },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  savedRowMain: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  historyRemoveButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaSpaced: {
    marginTop: spacing.md,
  },
  footerLeft: {
    flexDirection: 'column',
    minWidth: 96,
    alignItems: 'flex-start',
    gap: spacing.sm,
    flexShrink: 1,
    paddingRight: spacing.sm,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  saveText: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    fontWeight: '600',
  },
  saveTextActive: {
    color: colors.brand.secondary,
  },
  zeroHint: {
    ...typography.caption,
    color: colors.brand.secondary,
    marginBottom: spacing.sm,
    marginHorizontal: spacing.lg,
    textAlign: 'center',
    backgroundColor: colors.brand.page,
    paddingTop: spacing.sm,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: colors.brand.page,
  },
  resetText: {
    ...typography.bodySmall,
    color: colors.brand.ink,
    textDecorationLine: 'underline',
  },
  primaryBtn: {
    backgroundColor: colors.brand.secondary,
    minHeight: 46,
    flexShrink: 1,
    paddingHorizontal: 12,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  primaryBtnDisabled: {
    opacity: 0.45,
  },
  primaryText: {
    ...typography.bodyBold,
    fontSize: 14,
    flexShrink: 1,
    textAlign: 'center',
    color: colors.brand.primary,
  },
});
