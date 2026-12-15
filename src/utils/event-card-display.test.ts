import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  formatResolvedEventTagLabel,
  getEventCoverImageSource,
  getEventEchoesLabel,
  getEventImageUrls,
  getEventPrefetchUrls,
  uniqueImageUrls,
  getEventSocialProofLabel,
  EVENT_LIST_COVER_DECODE_PX,
  EVENT_SOCIAL_PROOF_FIRST_LIKE,
  getVisibleEventTags,
  inscriptionPracticalRow,
  isHiddenDiscoveryTag,
  isInternalTagId,
  socialProofFirstName,
} from './event-card-display';

describe('visible event tags', () => {
  it('strips provenance and operational slugs', () => {
    assert.equal(isHiddenDiscoveryTag('openagenda_api_123'), true);
    assert.equal(isHiddenDiscoveryTag('needs_review'), true);
    assert.equal(isHiddenDiscoveryTag('jazz'), false);
    assert.deepEqual(
      getVisibleEventTags(['openagenda_api', 'needs_category', 'jazz', 'vide_grenier', '1']),
      ['jazz', 'vide_grenier'],
    );
  });

  it('hides unresolved taxonomy ids', () => {
    const tagId = '16ea211a-c962-4cf9-96d0-ab28447991f4';
    assert.equal(isInternalTagId(tagId), true);
    assert.equal(isHiddenDiscoveryTag(tagId), true);
    assert.deepEqual(getVisibleEventTags(['jazz', tagId]), ['jazz']);
  });

  it('resolves taxonomy ids to slugs when a lookup is provided', () => {
    const tagId = '16ea211a-c962-4cf9-96d0-ab28447991f4';
    assert.deepEqual(
      getVisibleEventTags(['jazz', tagId], {
        [tagId]: { slug: 'famille', label: 'Famille' },
      }),
      ['jazz', 'famille'],
    );
  });

  it('prefers taxonomy labels over raw slugs', () => {
    assert.equal(
      formatResolvedEventTagLabel('vide_grenier', {
        vide_grenier: { slug: 'vide_grenier', label: 'Vide-grenier' },
      }),
      'Vide-grenier',
    );
  });
});

describe('event media prefetch urls', () => {
  it('prefetches the cover already shown on the card', () => {
    const event = {
      cover_url: 'https://cdn.example/cover.jpg',
      media: [],
    };
    assert.deepEqual(getEventPrefetchUrls(event), ['https://cdn.example/cover.jpg']);
    assert.deepEqual(getEventImageUrls(event), getEventPrefetchUrls(event));
  });

  it('skips empty or placeholder covers', () => {
    assert.deepEqual(getEventPrefetchUrls({ cover_url: 'null', media: [] }), []);
    assert.deepEqual(getEventPrefetchUrls(null), []);
  });

  it('counts one file once when the cover, the gallery and a contribution share it', () => {
    const file =
      'https://cdn.example/storage/v1/object/public/event-media/contrib/photo.jpg';
    assert.deepEqual(
      uniqueImageUrls([
        'https://cdn.example/cover.jpg',
        file,
        `${file}?t=1`,
        'https://cdn.example/storage/v1/render/image/public/event-media/contrib/photo.jpg',
      ]),
      ['https://cdn.example/cover.jpg', file],
    );
  });

  it('can prefetch the gallery already attached to the event', () => {
    assert.deepEqual(
      getEventPrefetchUrls(
        {
          cover_url: 'https://cdn.example/cover.jpg',
          media: [{ url: 'https://cdn.example/extra.jpg' } as never],
        },
        { includeGallery: true },
      ),
      ['https://cdn.example/cover.jpg', 'https://cdn.example/extra.jpg'],
    );
  });

  it('keeps the same URI and cache key for list decode and fiche hero', () => {
    const uri = 'https://cdn.example/cover.jpg';
    const list = getEventCoverImageSource(uri, 'list');
    const detail = getEventCoverImageSource(uri, 'detail');
    assert.equal(list.uri, detail.uri);
    assert.equal(list.cacheKey, detail.cacheKey);
    assert.equal(list.cacheKey, uri);
    assert.equal(list.width, EVENT_LIST_COVER_DECODE_PX);
    assert.equal(detail.width, undefined);
  });
});

describe('event card social proof', () => {
  it('invites the first like when nobody liked', () => {
    assert.equal(getEventSocialProofLabel({ likesCount: 0 }), EVENT_SOCIAL_PROOF_FIRST_LIKE);
    assert.equal(getEventSocialProofLabel({}), EVENT_SOCIAL_PROOF_FIRST_LIKE);
    assert.equal(
      getEventSocialProofLabel({ likesCount: 0, followedNames: ['Léa'] }),
      EVENT_SOCIAL_PROOF_FIRST_LIKE,
    );
  });

  it('keeps a like you just added even if the count has not caught up', () => {
    assert.equal(getEventSocialProofLabel({ likesCount: 0, isLiked: true }), '1 personne aime');
  });

  it('prefers followed peers over a raw like count', () => {
    assert.equal(
      getEventSocialProofLabel({ likesCount: 12, followedNames: ['Léa Martin'] }),
      'Aimé par Léa',
    );
    assert.equal(
      getEventSocialProofLabel({ likesCount: 12, followedNames: ['Léa Martin', 'Paul', 'Nina'] }),
      'Léa et 2 amis',
    );
    assert.equal(
      getEventSocialProofLabel({ likesCount: 4, followedNames: ['Léa', 'Paul'] }),
      'Léa et 1 ami',
    );
  });

  it('falls back to the public like count, or an empty-state invite', () => {
    assert.equal(getEventSocialProofLabel({ likesCount: 1 }), '1 personne aime');
    assert.equal(getEventSocialProofLabel({ likesCount: 12 }), '12 personnes aiment');
  });

  it('treats a generic member label as a followed peer', () => {
    assert.equal(socialProofFirstName('Membre'), 'un suivi');
    assert.equal(
      getEventSocialProofLabel({ likesCount: 3, followedNames: ['Membre'] }),
      'Aimé par un suivi',
    );
  });

  it('shows echoes only when there is at least one comment', () => {
    assert.equal(getEventEchoesLabel(0), null);
    assert.equal(getEventEchoesLabel(1), '1 écho');
    assert.equal(getEventEchoesLabel(3), '3 échos');
  });
});

describe('inscription on the event fiche', () => {
  it('says required only when registration is known to be required', () => {
    assert.deepEqual(inscriptionPracticalRow(true, 'https://orga.example'), {
      value: 'Requise',
      opensSite: false,
    });
  });

  it('does not claim registration is optional when it is unknown', () => {
    assert.equal(inscriptionPracticalRow(false, null), null);
    assert.equal(inscriptionPracticalRow(null, '   '), null);
    assert.deepEqual(inscriptionPracticalRow(false, 'https://orga.example'), {
      value: 'Vérifier sur le site',
      opensSite: true,
    });
  });
});
