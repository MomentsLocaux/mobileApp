import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveNotificationRoute } from './notification-routing';

test('a change request opens the event editor, not the public page', () => {
  assert.deepEqual(
    resolveNotificationRoute('event_request_changes', { eventId: 'evt-1' }),
    { href: '/events/create?edit=evt-1' },
  );
  assert.deepEqual(
    resolveNotificationRoute('event_request_changes', { event_id: 'evt-2' }),
    { href: '/events/create?edit=evt-2' },
  );
});

test('a change request without an event id falls back to the suggestion list', () => {
  const route = resolveNotificationRoute('event_request_changes', {});
  assert.ok(
    route.href === '/profile/my-suggestions' || route.href === '/profile/my-events',
  );
});

test('another notification that carries an event id opens the dismissable sheet', () => {
  assert.deepEqual(resolveNotificationRoute('event_published', { eventId: 'evt-1' }), {
    href: '/map-event/evt-1?origin=notification',
  });
});

test('one nearby event opens its page', () => {
  assert.deepEqual(
    resolveNotificationRoute('event_nearby_new', {
      kind: 'event_nearby_digest',
      eventId: '11111111-1111-4111-8111-111111111111',
      eventIds: '11111111-1111-4111-8111-111111111111',
    }),
    { href: '/map-event/11111111-1111-4111-8111-111111111111?origin=notification' },
  );
});

test('several nearby events open the review question, not the map', () => {
  const first = '11111111-1111-4111-8111-111111111111';
  const second = '22222222-2222-4222-8222-222222222222';
  assert.deepEqual(
    resolveNotificationRoute('event_nearby_new', {
      kind: 'event_nearby_digest',
      eventIds: `${first},${second}`,
      route: 'map',
    }),
    { href: `/notifications/nearby-review?ids=${first},${second}` },
  );
});

test('mention links resolve the exact discussion, reply or photo and reject malformed ids', () => {
  const eventId = 'c0dd0902-d85c-41d7-b320-f323e6269a09';
  const commentId = 'fc9303c9-8e93-456c-990c-7c5ad27170d2';
  const route = (extra = {}) => resolveNotificationRoute('social_mention', { eventId, commentId, ...extra }).href;
  assert.equal(route({ parentId: commentId }), `/events/echoes?id=${eventId}&commentId=${commentId}`);
  assert.equal(route({ commentId: '../test' }), '/notifications');
  assert.equal(route({ postId: 'official:bad' }), '/notifications');
  if (process.env.EXPO_PUBLIC_FEATURE_EVENT_ALBUM === 'true') {
    assert.equal(route(), `/events/${eventId}/album?commentId=${commentId}`);
    assert.equal(route({ postId: 'official:' + eventId }), `/events/${eventId}/album?postId=official%3A${eventId}&commentId=${commentId}`);
  } else {
    assert.equal(route(), `/events/echoes?id=${eventId}&commentId=${commentId}`);
    assert.equal(route({ postId: 'official:' + eventId }), `/map-event/${eventId}?origin=notification`);
  }
});

test('digest V2 accepts only a snapshot identifier, never inline destinations', () => {
  const digestId = 'c0dd0902-d85c-41d7-b320-f323e6269a09';
  const open = (id: string) => resolveNotificationRoute('event_nearby_new', {
    kind: 'digest_v2', digestId: id, route: 'map',
  }).href;
  assert.equal(open(digestId), '/notifications/digest?id=' + digestId);
  assert.equal(open('../private'), '/notifications');
});

test('server recap, deferred single, cancellation and changed venue open their intended destinations', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  const event = '/map-event/' + id + '?origin=notification';
  assert.equal(resolveNotificationRoute('event_nearby_new', { kind: 'digest_single', eventId: id }).href, event);
  assert.equal(resolveNotificationRoute('event_nearby_new', { kind: 'digest_v2', digestId: id }).href, '/notifications/digest?id=' + id);
  assert.equal(resolveNotificationRoute('system', { kind: 'event_cancelled', route: 'agenda' }).href, '/agenda');
  assert.equal(resolveNotificationRoute('system', { kind: 'event_changed', eventId: id }).href, event);
});

test('album reactions accept only scoped official targets and valid submission keys', () => {
  const eventId = 'c0dd0902-d85c-41d7-b320-f323e6269a09';
  const reaction = (viewKey: string) => resolveNotificationRoute('album_post_reaction', { eventId, viewKey }).href;
  if (process.env.EXPO_PUBLIC_FEATURE_EVENT_ALBUM === 'true') {
    assert.equal(reaction('official:' + eventId), '/events/' + eventId + '/album?postId=official%3A' + eventId);
    assert.equal(reaction('official:fc9303c9-8e93-456c-990c-7c5ad27170d2'), '/notifications');
    assert.equal(reaction('submission:bad'), '/notifications');
  } else assert.equal(reaction('official:' + eventId), '/map-event/' + eventId + '?origin=notification');
});
