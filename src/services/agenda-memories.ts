import AsyncStorage from '@react-native-async-storage/async-storage';

// Independent of likes and public check-ins. Store only IDs, never photos or locations.
const key = (owner: string) => 'agenda-lived-v1-' + owner;
const answersKey = (owner: string) => 'agenda-answered-v1-' + owner;
let pending = Promise.resolve();

async function read(owner: string, storageKey = key(owner)): Promise<string[]> {
  const raw = await AsyncStorage.getItem(storageKey);
  if (!raw) return [];
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value) || !value.every(id => typeof id === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))) throw new Error('Invalid agenda data');
  return value;
}

export function readLivedIds(owner: string) {
  return pending.then(() => read(owner));
}

export function setLived(owner: string, id: string, marked: boolean) {
  const update = pending.then(async () => {
    const ids = new Set(await read(owner));
    if (marked) ids.add(id);
    else ids.delete(id);
    await AsyncStorage.setItem(key(owner), JSON.stringify([...ids]));
    return [...ids];
  });
  pending = update.then(() => undefined, () => undefined);
  return update;
}

export function readAnsweredIds(owner: string) {
  return pending.then(() => read(owner, answersKey(owner)));
}

export async function answerMoment(owner: string, id: string, yes: boolean) {
  if (yes) await setLived(owner, id, true);
  const update = pending.then(async () => {
    const answers = await read(owner, answersKey(owner));
    await AsyncStorage.setItem(answersKey(owner), JSON.stringify([...new Set([id, ...answers])].slice(0, 100)));
  });
  pending = update.catch(() => undefined);
  return update;
}

export function clearLivedIds(owner: string) {
  const update = pending.then(() => AsyncStorage.multiRemove([key(owner), answersKey(owner)]));
  pending = update.catch(() => undefined);
  return update;
}
