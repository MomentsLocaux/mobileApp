import { resolveSharedEventPath } from '../src/utils/event-share-message';

export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  return resolveSharedEventPath(path);
}
