import React from 'react';
import { createLucideIcon, type LucideIcon } from 'lucide-react-native';
import { actionPaths } from '@/constants/brand-icon-artwork';

function actionIcon(name: keyof typeof actionPaths): LucideIcon {
  const Glyph = createLucideIcon(name, [['path', { key: name, d: actionPaths[name] }]]);
  const Icon: LucideIcon = React.memo((props: React.ComponentProps<LucideIcon>) => (
    <Glyph strokeWidth={1.85} {...props} />
  ));
  Icon.displayName = name;
  return Icon;
}

export const AgendaIcon = actionIcon('calendar');
export const DateIcon = actionIcon('date');
export const LocationIcon = actionIcon('pin');
export const BackIcon = actionIcon('back');
export const CloseIcon = actionIcon('close');
export const ShareIcon = actionIcon('share');
export const HeartIcon = actionIcon('heart');
export const SettingsIcon = actionIcon('settings');
