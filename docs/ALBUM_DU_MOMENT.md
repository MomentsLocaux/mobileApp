# Album du moment (ALBUM-001)

Branche : `feat/album-du-moment`  
Flag : `EXPO_PUBLIC_FEATURE_EVENT_ALBUM` (`features.eventAlbum`, défaut OFF)

## Surfaces
- Entrée fiche : `EventAlbumEntryCard` (remplace Les échos lorsque le flag est ON ; route echoes conservée).
- Écran : `/events/[id]/album` → `EventAlbumScreen`.
- Cycle de vie : `src/utils/event-album-lifecycle.ts`.

## Migrations locales (non appliquées à distance)
1. `20261201110000_album_001_security_hardening.sql`
2. `20261201110100_album_001_functional_schema.sql`
3. `20261201110200_album_001_historical_backfill.sql`
4. `20261201110300_album_001_notifications_stub.sql`

## Stratégie médias historiques
Mesure PRD : ~109k covers, très peu de `event_media` / soumissions.
→ Adaptateur virtuel pour l’officiel ; matérialisation seulement des contributions approuvées.

## Assets manquants
- Illustration polaroids dédiée pour le CTA (placeholder actuel = stack de miniatures / pictos).
