import assert from 'node:assert/strict';
import test from 'node:test';
import { editMentions, insertMention, mentionPayload, mentionQuery, validMentions } from './comment-mentions';

const friend = { id: 'alice', display_name: 'Élodie Martin', avatar_url: null };
test('mentions follow the caret, including accented names, but ignore email addresses', () => {
  assert.equal(mentionQuery('a@local.fr', 10), null);
  assert.equal(mentionQuery('@@alice', 7), null);
  assert.deepEqual(mentionQuery('Salut @Élo !', 10), { query: 'Élo', start: 6, end: 10 });
  assert.equal(mentionQuery('@', 1)?.query, '');
});
test('mentions keep Unicode code point offsets across edits and trimming', () => {
  const text = '  👋 @él';
  const next = insertMention(text, [], mentionQuery(text, text.length)!, friend)!;
  assert.equal(next.value, '  👋 @Élodie Martin ');
  assert.deepEqual(mentionPayload(next.value, next.mentions).mentions, [{ id: 'alice', name: 'Élodie Martin', start: 2 }]);
  assert.equal(editMentions(next.value, '👍 ' + next.value, next.mentions)[0].start, 6);
  assert.deepEqual(editMentions(next.value, next.value.replace('Martin', 'Duval'), next.mentions), []);
  assert.deepEqual(mentionPayload('@Élodie Martin', []), {});
});
test('metadata cannot attach to a partial word or overlap another mention', () => {
  const m = { id: '1', name: 'Cam', start: 0 };
  assert.deepEqual(validMentions('@Camille', [m]), []);
  assert.deepEqual(validMentions('@Cam !', [m, m]), [m]);
});
test('homonyms retain distinct ids and a sixth selection is declined', () => {
  let text = '';
  let mentions: ReturnType<typeof editMentions> = [];
  for (let i = 0; i < 5; i++) {
    text += '@';
    const next = insertMention(text, mentions, mentionQuery(text, text.length)!, { ...friend, id: String(i) })!;
    text = next.value;
    mentions = next.mentions;
  }
  assert.deepEqual(mentions.map(m => m.id), ['0', '1', '2', '3', '4']);
  assert.equal(insertMention(text + '@', mentions, mentionQuery(text + '@', text.length + 1)!, friend), null);
});
