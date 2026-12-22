// Approved 24-unit artwork shared by BrandIcon and Lucide-compatible controls.
export const actionPaths = {
  share: 'M12 15V3m-5 5 5-5 5 5M4 13v4q0 4 4 4h8q4 0 4-4v-4',
  heart: 'M12 21C9 19 2 14 2 8.5 2 3 8 1 12 6c4-5 10-3 10 2.5C22 14 15 19 12 21Z',
  back: 'M11 5l-7 7 7 7M4 12h16',
  close: 'M6 6l12 12M18 6 6 18',
  calendar: 'M7 5h10q4 0 4 4v8q0 4-4 4H7q-4 0-4-4V9q0-4 4-4ZM8 3v4m8-4v4M9 14l2 2 4-4',
  date: 'M7 5h10q4 0 4 4v8q0 4-4 4H7q-4 0-4-4V9q0-4 4-4ZM8 3v4m8-4v4M3 11h18',
  pin: 'M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  settings: 'M3 7h3m6 0h9M3 17h9m6 0h3M12 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0M18 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
} as const;

/** Purpose-drawn silhouettes from the UI-RELIEF-001 study (`audits/ui-relief-event/proposal.html`). */

export const brandIconArtwork = {
  // Rendered by BrandMark in BrandIcon, using the 32 × 32 Signature B geometry.
  proposals: { body: '', detail: '' },
  home: {
    body: 'M3 10.5 12 3l9 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19.5Z',
    detail: 'M9 21v-7h6v7',
  },
  search: { body: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z', detail: 'm15 15 6 6M6 10a4 4 0 0 1 4-4' },
  map: { body: 'm3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2Z', detail: 'M9 3v16M15 5v16' },
  sparkles: {
    body: 'm11 3 2.4 6.6L20 12l-6.6 2.4L11 21l-2.4-6.6L2 12l6.6-2.4Z',
    detail: 'm19 2 .8 2.2L22 5l-2.2.8L19 8l-.8-2.2L16 5l2.2-.8Z',
  },
  heart: { body: actionPaths.heart, detail: '' },
  user: {
    body: 'M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM4 21v-2a8 6 0 0 1 16 0v2Z',
    detail: 'M7 18c.8-1.8 2.5-2.5 5-2.5',
  },
  users: {
    body: 'M9 3a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7ZM2 20v-2a7 5 0 0 1 14 0v2Z',
    detail: 'M17 4a3 3 0 0 1 0 6M18 13c3 0 4 2 4 5v2h-3',
  },
  bell: { body: 'M5 10a7 7 0 0 1 14 0v4l2 3v1H3v-1l2-3Z', detail: 'M9 21h6M8 10a4 4 0 0 1 4-4M11 2h2' },
  settings: { body: actionPaths.settings, detail: '' },
  date: { body: actionPaths.date, detail: '' },
  calendar: { body: actionPaths.calendar, detail: '' },
  pin: { body: actionPaths.pin, detail: '' },
  navigation: { body: 'm3 10 18-7-7 18-3-8Z', detail: 'm11 13 6-6' },
  mail: {
    body: 'M4 5h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
    detail: 'm3 7 9 7 9-7',
  },
  back: { body: '', detail: actionPaths.back },
  share: { body: '', detail: actionPaths.share },
  bulb: {
    body: 'M8 17c0-3-4-4-4-8a8 7 0 0 1 16 0c0 4-4 5-4 8ZM9 21h6',
    detail: 'M8 9a4 3 0 0 1 4-3M10 13l2 2 2-2M12 15v2',
  },
  plus: { body: 'M11 5v6H5v2h6v6h2v-6h6v-2h-6V5z', detail: '' },
  pen: {
    body: '',
    detail: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z',
  },
  flag: {
    body: 'M5 4h12l-2.2 4.5L17 13H5z',
    detail: 'M5 4v17',
  },
  close: { body: '', detail: actionPaths.close },
  bug: { body: 'M7 9a5 5 0 0 1 10 0v7a5 5 0 0 1-10 0Z', detail: 'M12 11v9M7 11H3M17 11h4M7 16H3M17 16h4M8 5 6 3M16 5l2-2' },
  logout: { body: 'M11 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6Z', detail: 'M9 12h13m-4-4 4 4-4 4' },
  info: { body: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z', detail: 'M12 11v6M12 7v.1' },
} as const;

export type BrandIconName = keyof typeof brandIconArtwork;

/** The twelve specimens shown in the visual study, in board order. */
export const BRAND_ICON_STUDY_NAMES = [
  'home',
  'map',
  'sparkles',
  'heart',
  'user',
  'users',
  'bell',
  'settings',
  'calendar',
  'pin',
  'navigation',
  'mail',
] as const satisfies readonly BrandIconName[];
