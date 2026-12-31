import React, { useEffect, useState } from 'react';
import type { ImageStyle, StyleProp, ViewStyle } from 'react-native';
import { EventCoverImage, type EventCoverImageProps } from './EventCoverImage';
import { EventCoverPlaceholder } from './EventCoverPlaceholder';

type Props = {
  uri?: string | null;
  category?: string | null;
  height: number;
  style?: StyleProp<ImageStyle>;
  placeholderStyle?: StyleProp<ViewStyle>;
  recyclingKey?: string;
  variant?: EventCoverImageProps['variant'];
  contentFit?: EventCoverImageProps['contentFit'];
  onLoadEnd?: () => void;
  onError?: (uri: string) => void;
};

/** Cover photo, or the category fallback when the URL is missing or fails to load. */
export function EventCoverOrPlaceholder({
  uri,
  category,
  height,
  style,
  placeholderStyle,
  recyclingKey,
  variant,
  contentFit,
  onLoadEnd,
  onError,
}: Props) {
  const [failedUri, setFailedUri] = useState<string | null>(null);

  useEffect(() => {
    setFailedUri(null);
  }, [uri]);

  if (!uri || failedUri === uri) {
    return (
      <EventCoverPlaceholder
        category={category}
        height={height}
        style={placeholderStyle ?? (style as StyleProp<ViewStyle>)}
      />
    );
  }

  return (
    <EventCoverImage
      uri={uri}
      style={style}
      recyclingKey={recyclingKey}
      variant={variant}
      contentFit={contentFit}
      onLoadEnd={onLoadEnd}
      onError={() => {
        setFailedUri(uri);
        onError?.(uri);
      }}
    />
  );
}
