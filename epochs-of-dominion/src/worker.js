// Cloudflare entry point. Files in public/ are served as static assets before this code runs,
// so it only sees /ws and unknown paths. It speaks the same protocol as server.py.
const ROOM = /^(probe|eod-[a-z0-9]{4})$/, HALL = 'eod-hall', MAX = 16384, no = (status, text) => new Response(text, { status });

export default {
  async fetch(request, env) {
    const url = new URL(request.url); if (url.pathname !== '/ws') return env.ASSETS.fetch(request);
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return no(426, 'Expected a WebSocket');
    let from = ''; try { from = new URL(request.headers.get('Origin')).host; } catch { } if (from !== url.host) return no(403, 'Forbidden');
    const room = url.searchParams.get('room') || ''; if (!ROOM.test(room)) return no(400, 'Unknown room');
    return env.ROOMS.get(env.ROOMS.idFromName(room)).fetch(request);
  },
};

// One object per match. Each socket carries its player's id and latest state as an attachment,
// which survives when Cloudflare puts an idle room to sleep.
export class Room {
  constructor(ctx) { this.ctx = ctx; }
  async fetch(request) {
    const all = this.ctx.getWebSockets(), hall = new URL(request.url).searchParams.get('room') === HALL; if (all.length >= (hall ? 200 : 16)) return no(503, 'Room is full');
    const [client, server] = Object.values(new WebSocketPair()), id = crypto.randomUUID().replaceAll('-', '').slice(0, 12);
    this.ctx.acceptWebSocket(server); server.serializeAttachment({ id, d: {} }); server.send(JSON.stringify({ you: id }));
    for (const ws of all) { const a = ws.deserializeAttachment(); if (a) this.send(server, JSON.stringify(a)); }
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, text) {
    const a = ws.deserializeAttachment(); if (!a) return; if (typeof text !== 'string' || text.length > MAX) return this.drop(ws, 1009);
    let d; try { d = JSON.parse(text); } catch { return this.drop(ws, 1007); } if (!d || typeof d !== 'object' || Array.isArray(d)) return;
    const next = { id: a.id, d }; try { ws.serializeAttachment(next); } catch { return this.drop(ws, 1009); } this.tell(ws, JSON.stringify(next));
  }
  webSocketClose(ws) { this.drop(ws, 1000); }
  webSocketError(ws) { this.drop(ws, 1011); }
  // Tells the others once, then closes our side
  drop(ws, code) { const a = ws.deserializeAttachment(); if (a) { ws.serializeAttachment(null); this.tell(ws, JSON.stringify({ gone: a.id })); } try { ws.close(code); } catch { } }
  tell(from, text) { for (const ws of this.ctx.getWebSockets()) if (ws !== from) this.send(ws, text); }
  send(ws, text) { try { ws.send(text); } catch { } }
}
