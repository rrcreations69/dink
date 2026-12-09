// One typed client for web, mobile and desktop. Part 2 adds auth + 401→refresh→retry here, once.
import type { Health } from '@dink/shared';
import { io, type Socket } from 'socket.io-client';

export function createApi(baseUrl: string) {
  return {
    async health(): Promise<Health> {
      const res = await fetch(`${baseUrl}/health`);
      if (!res.ok) throw new Error(`health check failed: ${res.status}`);
      return res.json();
    },
    connect(accessToken: string): Socket {
      return io(baseUrl, { auth: { token: accessToken } });
    },
  };
}
