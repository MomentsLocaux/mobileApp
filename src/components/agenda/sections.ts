export type HubTab = 'moments' | 'agenda' | 'following' | 'hidden';

export const HUB_TABS = [
  { value: 'moments' as const, label: 'Mes moments' },
  { value: 'agenda' as const, label: 'Calendrier' },
  { value: 'following' as const, label: 'Suivis' },
  { value: 'hidden' as const, label: 'Masqués' },
];
