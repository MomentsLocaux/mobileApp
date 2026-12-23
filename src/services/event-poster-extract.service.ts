import { supabase } from '@/lib/supabase/client';
import type { PosterExtractFailure, PosterExtractResult, PosterExtractSuccess } from '@/types/poster-extract';
import { uploadReviewImage } from './review-media.service';
import type { PosterAnalysisStepId } from '@/utils/poster-analysis-progress';

export type PosterAnalysisProgressHandler = (stepId: PosterAnalysisStepId) => void;

const EDGE_FUNCTION = 'suggest-event-from-poster';


export type UploadPosterImageResult = {
  storagePath: string;
  publicUrl: string;
  previewUri: string;
};

/** Upload poster image to Storage as JPEG (reused as event cover). */
export async function uploadPosterImage(
  userId: string,
  localUri: string,
  _mimeType?: string,
  onProgress?: PosterAnalysisProgressHandler,
): Promise<UploadPosterImageResult> {
  onProgress?.('prepare');
  return uploadReviewImage(userId, 'poster', localUri, () => onProgress?.('upload'));

}

async function parseEdgeError(error: unknown): Promise<PosterExtractFailure | null> {
  const response = (error as { context?: Response })?.context;
  if (!response) return null;
  try {
    const payload = (await response.json()) as PosterExtractFailure;
    if (payload?.message) return payload;
  } catch {
    // ignore
  }
  return null;
}

/** Call vision edge function with a short-lived image URL. */
export async function extractEventFromPosterImage(
  imageUrl: string,
  draftId: string,
): Promise<PosterExtractResult> {
  const { data, error } = await supabase.functions.invoke<PosterExtractSuccess | PosterExtractFailure>(
    EDGE_FUNCTION,
    { body: { image_url: imageUrl, draft_id: draftId } },
  );

  if (error) {
    const parsed = await parseEdgeError(error);
    if (parsed) return parsed;
    return {
      ok: false,
      code: 'service_error',
      message: 'Analyse indisponible pour le moment. Tu peux saisir l’événement manuellement.',
    };
  }

  if (!data) {
    return {
      ok: false,
      code: 'service_error',
      message: 'Analyse indisponible pour le moment. Tu peux saisir l’événement manuellement.',
    };
  }

  if (data.ok === true && data.detected_event) {
    return data;
  }

  const failure = data as PosterExtractFailure;
  return {
    ok: false,
    code: failure.code ?? 'service_error',
    message:
      failure.message ??
      'Analyse indisponible pour le moment. Tu peux saisir l’événement manuellement.',
    detected_event: failure.detected_event,
    warnings: failure.warnings,
    quota: failure.quota,
  };
}

/** Upload then analyze — primary mobile path (SCRUM-108). */
export async function uploadAndExtractEventFromPoster(
  userId: string,
  localUri: string,
  draftId: string,
  mimeType?: string,
  onProgress?: PosterAnalysisProgressHandler,
): Promise<
  | { ok: true; upload: UploadPosterImageResult; extraction: PosterExtractSuccess }
  | { ok: false; upload?: UploadPosterImageResult; result: PosterExtractFailure }
> {
  let upload: UploadPosterImageResult;
  try {
    upload = await uploadPosterImage(userId, localUri, mimeType, onProgress);
  } catch {
    return {
      ok: false,
      result: {
        ok: false,
        code: 'service_error',
        message: 'Impossible de téléverser l’image. Réessaie ou saisis manuellement.',
      },
    };
  }

  onProgress?.('vision');
  const { data } = await supabase.storage.from('event-review').createSignedUrl(upload.storagePath, 300);
  if (!data?.signedUrl) {
    return { ok: false, upload, result: { ok: false, code: 'service_error', message: 'Analyse indisponible.' } };
  }
  const extraction = await extractEventFromPosterImage(data.signedUrl, draftId);
  if (extraction.ok) {
    return { ok: true, upload, extraction };
  }

  return { ok: false, upload, result: extraction };
}
