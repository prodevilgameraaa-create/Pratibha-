import type { Response } from 'express';

export type LiveBusEventType =
  | 'session_updated'
  | 'announcement_posted'
  | 'question_updated'
  | 'participant_moderated';

export interface LiveBusEventPayload {
  type: LiveBusEventType;
  sessionId: string;
  at: string;
}

const clients = new Set<{ res: Response; sessionId: string | null }>();

export function registerLiveSseClient(res: Response, sessionId: string | null): () => void {
  const client = { res, sessionId };
  clients.add(client);
  return () => {
    clients.delete(client);
  };
}

export function broadcastLiveSessionEvent(type: LiveBusEventType, sessionId: string): void {
  const payload: LiveBusEventPayload = {
    type,
    sessionId,
    at: new Date().toISOString(),
  };
  const encoded = `event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of clients) {
    if (client.sessionId && client.sessionId !== sessionId) continue;
    try {
      client.res.write(encoded);
    } catch {
      clients.delete(client);
    }
  }
}
