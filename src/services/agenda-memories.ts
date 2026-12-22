import AsyncStorage from '@react-native-async-storage/async-storage';

// Independent of likes and public check-ins. Store only IDs, never photos or locations.
const key = (owner: string) => 'agenda-lived-v1-' + owner;
let pending = Promise.resolve();

async function read(owner: string): Promise<string[]> {
  const raw = await AsyncStorage.getItem(key(owner));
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

export function clearLivedIds(owner: string) {
  const update = pending.then(() => AsyncStorage.removeItem(key(owner)));
  pending = update.catch(() => undefined);
  return update;
}
