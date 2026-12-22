import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Alert,
  Platform,
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { useNavigation } from '@react-navigation/native';
import { Upload } from 'lucide-react-native';
import { LocationIcon } from '@/components/ui/ActionIcons';
import { AppBackground, Button, Input, ScreenHeader, UserAvatar } from '../../components/ui';
import { AvatarPresetPicker } from '@/components/onboarding/AvatarPresetPicker';
import { LocationPickerModal } from '@/components/events/LocationPickerModal';
import { useAuth } from '../../hooks';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAutoScrollOnFocus } from '../../hooks/useAutoScrollOnFocus';
import { ProfileService } from '../../services/profile.service';
import { setHomeLocationFromCoords } from '@/services/push.service';
import { getVisibleHomeLocation } from '@/services/home-location.service';
import { MapboxService } from '@/services/mapbox.service';
import type { EventLocation } from '@/hooks/useCreateEventStore';
import type { Profile } from '../../types/database';
import { colors, spacing, typography, borderRadius } from '../../constants/theme';
import {
  profileEditHasUnsavedChanges,
  profileLocationKey,
} from '@/utils/profile-edit-changes';
import { DemographicFields } from '@/components/profile/DemographicFields';
import { EMPTY_DEMOGRAPHICS, getDemographics, saveDemographics, type Demographics } from '@/services/demographics.service';

export default function ProfileEditScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { profile, user, refreshProfile } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const allowExitRef = useRef(false);
  const locationEditedRef = useRef(false);
  const homeBaselineKeyRef = useRef<string | null>(null);
  const [homeBaselineKey, setHomeBaselineKey] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState(profile?.display_name || '');
  const [demographics, setDemographics] = useState<Demographics>(EMPTY_DEMOGRAPHICS);
  const [savedDemographics, setSavedDemographics] = useState<Demographics>(EMPTY_DEMOGRAPHICS);
  const [bio, setBio] = useState(profile?.bio || '');
  const [avatarUri, setAvatarUri] = useState(profile?.avatar_url || '');
  const [coverUri, setCoverUri] = useState(profile?.cover_url || '');
  const [homeLocation, setHomeLocation] = useState<EventLocation | null>(null);
  const [locationModalVisible, setLocationModalVisible] = useState(false);
  const [locating, setLocating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const insets = useSafeAreaInsets();
  const { scrollViewRef, registerFieldRef, handleInputFocus, handleScroll } = useAutoScrollOnFocus();
  const seededProfileIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!profile?.id || seededProfileIdRef.current) return;
    seededProfileIdRef.current = profile.id;
    setDisplayName(profile.display_name || '');
    setBio(profile.bio || '');
    setAvatarUri(profile.avatar_url || '');
    setCoverUri(profile.cover_url || '');
  }, [profile]);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    void getDemographics(user.id)
      .then((value) => {
        if (cancelled) return;
        setDemographics(value);
        setSavedDemographics(value);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!profile?.id) return;
    let cancelled = false;
    void (async () => {
      const coords = await getVisibleHomeLocation(profile.id);
      if (cancelled) return;
      const next = coords
        ? {
            latitude: coords.lat,
            longitude: coords.lon,
            addressLabel: '',
            city: profile.city || '',
            postalCode: '',
            country: 'FR',
          }
        : null;
      if (coords) {
        const geo = await MapboxService.reverse(coords.lat, coords.lon);
        if (cancelled) return;
        if (next) {
          next.addressLabel = geo?.label || profile.city || 'Position enregistrée';
          next.city = geo?.city || profile.city || '';
          next.postalCode = geo?.postalCode || '';
          next.country = geo?.country || 'FR';
        }
      }
      const key = profileLocationKey(next);
      if (homeBaselineKeyRef.current === null) {
        homeBaselineKeyRef.current = key;
        setHomeBaselineKey(key);
      }
      if (!locationEditedRef.current) setHomeLocation(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [profile?.city, profile?.id]);

  const handleSave = async () => {
    if (!user || !profile) return;

    if (!displayName.trim()) {
      Alert.alert('Erreur', 'Le nom d\'affichage est requis');
      return;
    }

    setLoading(true);
    const updates: Partial<Omit<Profile, 'id' | 'created_at' | 'updated_at'>> = {
      display_name: displayName,
      bio: bio || null,
    };

    if (avatarUri && avatarUri !== profile.avatar_url) {
      updates.avatar_url = avatarUri;
    }
    if (coverUri && coverUri !== profile.cover_url) {
      updates.cover_url = coverUri;
    }
    if (homeLocation?.city) {
      updates.city = homeLocation.city;
    }

    const updatedProfile = await ProfileService.updateProfile(user.id, updates);
    try {
      await saveDemographics(user.id, demographics);
      setSavedDemographics(demographics);
    } catch {
      setLoading(false);
      Alert.alert('Profil', 'Le nom a été enregistré, mais les réponses facultatives n’ont pas pu l’être.');
      return;
    }
    if (homeLocation && Number.isFinite(homeLocation.latitude) && Number.isFinite(homeLocation.longitude)) {
      const saved = await setHomeLocationFromCoords(homeLocation.latitude, homeLocation.longitude);
      if (!saved) {
        setLoading(false);
        Alert.alert('Lieu de référence', 'Le profil a été enregistré, mais le lieu n’a pas pu être mis à jour.');
        return;
      }
    }
    setLoading(false);

    if (updatedProfile) {
      if (refreshProfile) {
        await refreshProfile();
      }
      allowExitRef.current = true;
      Alert.alert('Succès', 'Profil mis à jour');
      router.back();
    } else {
      Alert.alert('Erreur', 'Impossible de mettre à jour le profil');
    }
  };

  const demographicsKey = (value: Demographics) =>
    `${value.age_band ?? ''}|${value.household ?? ''}|${value.life_situation ?? ''}`;

  const hasUnsavedChanges = profile
    ? profileEditHasUnsavedChanges(
        {
          displayName,
          bio,
          avatarUrl: avatarUri,
          coverUrl: coverUri,
          locationKey: profileLocationKey(homeLocation),
          demographicsKey: demographicsKey(demographics),
        },
        {
          displayName: profile.display_name || '',
          bio: profile.bio || '',
          avatarUrl: profile.avatar_url || '',
          coverUrl: profile.cover_url || '',
          locationKey: homeBaselineKey ?? profileLocationKey(homeLocation),
          demographicsKey: demographicsKey(savedDemographics),
        },
      )
    : false;
  const hasUnsavedChangesRef = useRef(hasUnsavedChanges);
  hasUnsavedChangesRef.current = hasUnsavedChanges;
  const savingRef = useRef(loading);
  savingRef.current = loading;
  const handleSaveRef = useRef(handleSave);
  handleSaveRef.current = handleSave;

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (event) => {
      if (allowExitRef.current || savingRef.current || !hasUnsavedChangesRef.current) return;
      event.preventDefault();
      Alert.alert(
        'Modifications non enregistrées',
        'Si vous revenez en arrière, les changements en cours seront perdus.',
        [
          { text: 'Continuer la modification', style: 'cancel' },
          {
            text: 'Annuler les changements',
            style: 'destructive',
            onPress: () => {
              allowExitRef.current = true;
              navigation.dispatch(event.data.action);
            },
          },
          { text: 'Enregistrer', onPress: () => void handleSaveRef.current() },
        ],
      );
    });
    return unsubscribe;
  }, [navigation]);

  const handleUseCurrentPosition = async () => {
    if (locating) return;
    setLocating(true);
    try {
      let status = (await Location.getForegroundPermissionsAsync()).status;
      if (status !== 'granted') {
        status = (await Location.requestForegroundPermissionsAsync()).status;
      }
      if (status !== 'granted') {
        Alert.alert('Position', 'Autorisez la localisation pour utiliser votre position actuelle.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const geo = await MapboxService.reverseNearby(pos.coords.latitude, pos.coords.longitude);
      locationEditedRef.current = true;
      setHomeLocation({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        addressLabel:
          geo?.label ||
          `Ma position actuelle (${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)})`,
        city: geo?.city || '',
        postalCode: geo?.postalCode || '',
        country: geo?.country || 'FR',
      });
    } catch {
      Alert.alert('Position', 'Impossible de récupérer votre position actuelle.');
    } finally {
      setLocating(false);
    }
  };

  const pickNativeAvatar = async (source: 'library' | 'camera') => {
    if (!user) return;

    const permission =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permission.status !== 'granted') {
      Alert.alert(
        'Autorisation requise',
        source === 'camera'
          ? 'Veuillez autoriser l’appareil photo pour prendre un avatar.'
          : 'Veuillez autoriser l’accès à vos photos pour changer l’avatar.',
      );
      return;
    }

    const mediaTypes = [(ImagePicker as any).MediaType?.Images ?? 'images'] as any;
    const options = {
      mediaTypes,
      allowsEditing: true,
      aspect: [1, 1] as [number, number],
      quality: 0.8,
    };
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);

    if (result.canceled || !result.assets?.length) {
      return;
    }

    const asset = result.assets[0];
    if (!asset.uri) return;

    setUploadingAvatar(true);
    const uploadedUrl = await ProfileService.uploadAvatar(user.id, asset.uri);
    setUploadingAvatar(false);

    if (uploadedUrl) {
      setAvatarUri(uploadedUrl);
    } else {
      Alert.alert('Erreur', 'Impossible d\'uploader l\'avatar');
    }
  };

  const handleAvatarUpload = async () => {
    if (Platform.OS === 'web') {
      fileInputRef.current?.click();
      return;
    }

    Alert.alert('Photo de profil', 'Choisissez une option', [
      { text: 'Galerie', onPress: () => void pickNativeAvatar('library') },
      { text: 'Prendre une photo', onPress: () => void pickNativeAvatar('camera') },
      { text: 'Annuler', style: 'cancel' },
    ]);
  };

  const handleCoverUpload = async () => {
    if (!user) return;
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Autorisation requise', 'Veuillez autoriser l’accès à vos photos pour changer la couverture.');
      return;
    }
    const mediaTypes = [(ImagePicker as any).MediaType?.Images ?? 'images'] as any;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });
    if (result.canceled || !result.assets?.length) return;
    const asset = result.assets[0];
    if (!asset.uri) return;
    setUploadingAvatar(true);
    const uploadedUrl = await ProfileService.uploadAvatar(user.id, asset.uri);
    setUploadingAvatar(false);
    if (uploadedUrl) {
      setCoverUri(uploadedUrl);
      Alert.alert('Succès', 'Couverture mise à jour');
    } else {
      Alert.alert('Erreur', 'Impossible d\'uploader la couverture');
    }
  };

  const handleFileChange = async (event: any) => {
    if (!user) return;

    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      Alert.alert('Erreur', 'Veuillez sélectionner une image');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      Alert.alert('Erreur', 'L\'image ne doit pas dépasser 5 Mo');
      return;
    }

    setUploadingAvatar(true);

    const reader = new FileReader();
    reader.onload = async (e) => {
      const dataUrl = e.target?.result as string;
      const uploadedUrl = await ProfileService.uploadAvatar(user.id, dataUrl);

      if (uploadedUrl) {
        setAvatarUri(uploadedUrl);
        Alert.alert('Succès', 'Avatar uploadé');
      } else {
        Alert.alert('Erreur', 'Impossible d&apos;uploader l&apos;avatar');
      }
      setUploadingAvatar(false);
    };

    reader.readAsDataURL(file);
  };

  if (!profile) {
    return (
      <View style={styles.loadingContainer}>
        <AppBackground />
        <ActivityIndicator size="large" color={colors.brand.secondary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={insets.top}
    >
      <AppBackground />
      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={{ paddingBottom: spacing.xl + insets.bottom }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
      <ScreenHeader title="Modifier le profil" onBack={() => router.back()} />

      <View style={styles.header}>
        <TouchableOpacity style={styles.coverWrapper} onPress={handleCoverUpload} disabled={uploadingAvatar}>
          {coverUri ? (
            <Image source={{ uri: coverUri }} style={styles.cover} />
          ) : (
            <View style={[styles.cover, styles.coverPlaceholder]} />
          )}
          <View style={styles.coverOverlay}>
            <Text style={styles.coverText}>Changer la couverture</Text>
          </View>
        </TouchableOpacity>

        <View style={styles.avatarContainer}>
          <UserAvatar
            uri={avatarUri || null}
            name={displayName}
            size={120}
            style={styles.avatar}
          />
          <TouchableOpacity
            style={styles.cameraButton}
            onPress={handleAvatarUpload}
            disabled={uploadingAvatar}
            accessibilityRole="button"
            accessibilityLabel="Choisir une photo de profil"
          >
            {uploadingAvatar ? (
              <ActivityIndicator size="small" color={colors.brand.secondary} />
            ) : (
              <Upload size={20} color={colors.brand.primary} />
            )}
          </TouchableOpacity>
        </View>
        {Platform.OS === 'web' && (
          <input
            ref={fileInputRef as any}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
        )}
        <Text style={styles.uploadHint}>Créez votre avatar, choisissez un portrait ou une photo.</Text>
        <View style={styles.presetWrap}>
          <AvatarPresetPicker
            selectedUrl={avatarUri || null}
            onSelectPreset={setAvatarUri}
            onPressPhoto={handleAvatarUpload}
            photoBusy={uploadingAvatar}
          />
        </View>
      </View>

      <View style={styles.form}>
        <Input
          label="Nom d'affichage *"
          placeholder="Votre nom"
          value={displayName}
          onChangeText={setDisplayName}
          ref={registerFieldRef('displayName')}
          onFocus={() => handleInputFocus('displayName')}
        />
        <DemographicFields value={demographics} onChange={setDemographics} />

        <Input
          label="Bio"
          placeholder="Parlez-nous de vous..."
          value={bio}
          onChangeText={setBio}
          multiline
          numberOfLines={4}
          ref={registerFieldRef('bio')}
          onFocus={() => handleInputFocus('bio')}
        />

        <Text style={styles.locationLabel}>Lieu de référence</Text>
        <TouchableOpacity
          style={styles.locationField}
          onPress={() => setLocationModalVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Modifier le lieu de référence"
        >
          <LocationIcon size={18} color={colors.brand.secondary} />
          <Text
            style={[styles.locationValue, !homeLocation && !profile.city && styles.locationPlaceholder]}
            numberOfLines={2}
          >
            {homeLocation?.addressLabel || profile.city || 'Choisir un lieu'}
          </Text>
        </TouchableOpacity>
        <Text style={styles.locationHint}>
          Ville ou quartier pour les événements autour de vous et les alertes à proximité.
        </Text>
        <Button
          title={locating ? 'Localisation…' : 'Utiliser ma position actuelle'}
          variant="outline"
          size="sm"
          onPress={() => void handleUseCurrentPosition()}
          loading={locating}
          disabled={locating}
        />

        <View style={styles.infoBox}>
          <Text style={styles.infoLabel}>Email</Text>
          <Text style={styles.infoValue}>{profile.email}</Text>
        </View>

        <Button
          title="Enregistrer"
          onPress={handleSave}
          loading={loading}
          fullWidth
          style={styles.saveButton}
        />
      </View>
      </ScrollView>
      <LocationPickerModal
        visible={locationModalVisible}
        location={homeLocation}
        onClose={() => setLocationModalVisible(false)}
        onConfirmLocation={(location) => {
          locationEditedRef.current = true;
          setHomeLocation(location);
          setLocationModalVisible(false);
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.brand.page,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.brand.page,
  },
  header: {
    alignItems: 'center',
    backgroundColor: 'transparent',
    paddingBottom: spacing.lg,
    width: '100%',
  },
  coverWrapper: {
    width: '100%',
    height: 180,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  cover: {
    width: '100%',
    height: '100%',
  },
  coverPlaceholder: {
    backgroundColor: 'rgba(124, 181, 24,0.08)',
  },
  coverOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  coverText: {
    ...typography.caption,
    color: colors.neutral[0],
    fontWeight: '600',
  },
  avatarContainer: {
    position: 'relative',
    marginTop: -60,
    marginBottom: spacing.sm,
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: borderRadius.full,
    borderWidth: 4,
    borderColor: colors.brand.primary,
  },
  cameraButton: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: colors.brand.secondary,
    width: 40,
    height: 40,
    borderRadius: borderRadius.full,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: colors.brand.primary,
  },
  uploadHint: {
    ...typography.bodySmall,
    color: colors.brand.textSecondary,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
  },
  presetWrap: {
    width: '100%',
    paddingHorizontal: spacing.lg,
    marginTop: spacing.md,
  },
  form: {
    padding: spacing.lg,
  },
  locationLabel: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.brand.textSecondary,
    marginBottom: spacing.xs,
  },
  locationField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: 'rgba(26,51,41,0.12)',
    backgroundColor: colors.brand.surface,
  },
  locationValue: {
    ...typography.body,
    color: colors.brand.text,
    flex: 1,
  },
  locationPlaceholder: {
    color: colors.brand.textSecondary,
  },
  locationHint: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  infoBox: {
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.brand.line,
    marginBottom: spacing.md,
  },
  infoLabel: {
    ...typography.bodySmall,
    color: colors.brand.textSecondary,
    marginBottom: spacing.xs,
  },
  infoValue: {
    ...typography.body,
    color: colors.brand.text,
    fontWeight: '600',
  },
  saveButton: {
    marginTop: spacing.lg,
  },
});
