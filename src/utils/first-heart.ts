import { toLocalDateKey } from './agenda';

export type AgendaHint = { user: string; eventId: string; day: string; presenter?: Presenter };
type Presenter = (hint: AgendaHint | null) => void;

export function createAgendaHints({ current, read, save }: {
  current: () => string | undefined;
  read: (key: string) => Promise<string | null>;
  save: (key: string) => Promise<void>;
}) {
  const presenters: Presenter[] = [];
  const seen = new Set<string>();
  const checking = new Map<string, AgendaHint>();
  const hintKey = (user: string) => 'agenda-hint-v1-' + user;

  function registerAgendaHint(show: Presenter) {
    presenters.push(show);
    return () => {
      const index = presenters.indexOf(show);
      if (index >= 0) presenters.splice(index, 1);
      for (const [user, hint] of checking) {
        if (hint.presenter === show) checking.delete(user);
      }
    };
  }

  function acknowledgeHint(hint: AgendaHint) {
    if (checking.get(hint.user) !== hint || current() !== hint.user) return;
    seen.add(hint.user);
    checking.delete(hint.user);
    void save(hintKey(hint.user)).catch(() => undefined);
  }

  function cancelAgendaHint(user: string, eventId: string) {
    const request = checking.get(user);
    if (request?.eventId === eventId) {
      checking.delete(user);
      request.presenter?.(null);
    }
  }

  async function offerAgenda(user: string, eventId: string, startsAt: string) {
    if (seen.has(user) || checking.has(user) || !Number.isFinite(Date.parse(startsAt))) return;
    const request: AgendaHint = { user, eventId, day: toLocalDateKey(new Date(startsAt)) };
    checking.set(user, request);
    try {
      if (await read(hintKey(user))) {
        seen.add(user);
        return;
      }
      if (checking.get(user) !== request || current() !== user) return;
      request.presenter = presenters.at(-1);
      request.presenter?.(request);
    } finally {
      if (!request.presenter && checking.get(user) === request) checking.delete(user);
    }
  }

  return { registerAgendaHint, acknowledgeHint, cancelAgendaHint, offerAgenda };
}
