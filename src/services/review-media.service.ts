import { randomUUID } from 'expo-crypto';
import { supabase, supabaseUrl } from '@/lib/supabase/client';
import { normalizePosterImageForVision } from '@/utils/normalize-poster-image';

export async function uploadReviewImage(userId: string, kind: 'contrib' | 'poster', uri: string, ready?: () => void) {
  const jpeg = await normalizePosterImageForVision(uri);
  const bytes = await (await fetch(jpeg.uri)).arrayBuffer();
  const storagePath = `${userId}/${kind}-${randomUUID().toLowerCase()}.jpg`;
  ready?.();
  const { error } = await supabase.storage.from('event-review').upload(storagePath, bytes, {
    contentType: jpeg.mimeType,
    upsert: false,
  });
  if (error) throw error;
  return {
    storagePath,
    previewUri: jpeg.uri,
    publicUrl: `${supabaseUrl.replace(/\/$/, '')}/functions/v1/review-media?path=${storagePath}`,
  };
}
