#!/usr/bin/env python3
"""Local game server for Epochs of Dominion. Standard library only.

  python3 server.py            play on this computer (http://localhost:8765)
  python3 server.py --lan      let others on your network join
"""
import argparse, asyncio, base64, hashlib, json, mimetypes, os, secrets, socket, struct
from urllib.parse import urlsplit, parse_qs, unquote

ROOT = os.path.join(os.path.dirname(os.path.realpath(__file__)), "public")
PUBLIC = ("index.html", "js/", "css/")
MAX = 16384
ROOMS = {}
mimetypes.add_type("text/javascript", ".js")


def frame(text):
    b = text.encode()
    n = len(b)
    head = b"\x81" + (bytes([n]) if n < 126 else b"\x7e" + struct.pack(">H", n) if n < 65536 else b"\x7f" + struct.pack(">Q", n))
    return head + b


async def read_frame(r):
    a, b = await r.readexactly(2)
    n = b & 127
    if n == 126:
        n = struct.unpack(">H", await r.readexactly(2))[0]
    elif n == 127:
        n = struct.unpack(">Q", await r.readexactly(8))[0]
    if n > MAX or not b & 128:
        raise ConnectionError("bad frame")
    mask = await r.readexactly(4)
    data = await r.readexactly(n)
    return a & 15, bytes(c ^ mask[i & 3] for i, c in enumerate(data))


async def websocket(r, w, headers, query):
    origin = headers.get("origin", "")
    if urlsplit(origin).netloc != headers.get("host"):
        w.write(b"HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n")
        return
    name = (query.get("room") or [""])[0][:48]
    if len(ROOMS) > 500 and name not in ROOMS:
        return
    key = base64.b64encode(hashlib.sha1((headers["sec-websocket-key"] + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").encode()).digest()).decode()
    w.write(f"HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: {key}\r\n\r\n".encode())
    room, me = ROOMS.setdefault(name, {}), secrets.token_hex(6)
    w.write(frame(json.dumps({"you": me})))
    for pid, (_, state) in room.items():
        w.write(frame(json.dumps({"id": pid, "d": state})))
    room[me] = [w, {}]

    def tell(msg):
        f = frame(msg)
        for pid, (other, _) in list(room.items()):
            # A reader that stopped reading is cut off instead of filling memory
            if pid != me and not other.is_closing():
                if other.transport.get_write_buffer_size() > 1 << 20:
                    other.close()
                else:
                    other.write(f)

    try:
        while True:
            op, data = await read_frame(r)
            if op == 8:
                break
            if op == 9:
                w.write(b"\x8a" + bytes([len(data)]) + data)
            if op == 1:
                state = json.loads(data)
                if isinstance(state, dict):
                    room[me][1] = state
                    tell(json.dumps({"id": me, "d": state}))
    finally:
        room.pop(me, None)
        tell(json.dumps({"gone": me}))
        if not room:
            ROOMS.pop(name, None)


async def handle(r, w):
    try:
        head = (await asyncio.wait_for(r.readuntil(b"\r\n\r\n"), 15)).decode("latin1").split("\r\n")
        method, target, _ = head[0].split(" ", 2)
        headers = {k.strip().lower(): v.strip() for k, _, v in (h.partition(":") for h in head[1:]) if k}
        url = urlsplit(target)
        if url.path == "/ws" and "sec-websocket-key" in headers:
            await websocket(r, w, headers, parse_qs(url.query))
            return
        rel = unquote(url.path).lstrip("/") or "index.html"
        path = os.path.realpath(os.path.join(ROOT, rel))
        ok = method in ("GET", "HEAD") and os.path.relpath(path, ROOT).startswith(PUBLIC) and os.path.isfile(path)
        body = open(path, "rb").read() if ok else b"Not found"
        kind = (mimetypes.guess_type(path)[0] or "application/octet-stream") if ok else "text/plain"
        w.write(f"HTTP/1.1 {'200 OK' if ok else '404 Not Found'}\r\nContent-Type: {kind}; charset=utf-8\r\nContent-Length: {len(body)}\r\nCache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n".encode())
        if method != "HEAD":
            w.write(body)
        await w.drain()
    except (ConnectionError, asyncio.IncompleteReadError, asyncio.TimeoutError, asyncio.LimitOverrunError, ValueError, KeyError):
        pass
    finally:
        w.close()


async def main():
    a = argparse.ArgumentParser()
    a.add_argument("--port", type=int, default=8765)
    a.add_argument("--lan", action="store_true", help="accept players from your network")
    a = a.parse_args()
    s = await asyncio.start_server(handle, "0.0.0.0" if a.lan else "127.0.0.1", a.port)
    print(f"Epochs of Dominion: http://localhost:{a.port}", flush=True)
    if a.lan:
        try:
            q = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            q.connect(("192.0.2.1", 9))  # picks the outgoing interface, sends nothing
            print(f"Other players open: http://{q.getsockname()[0]}:{a.port}", flush=True)
        except OSError:
            pass
    async with s:
        await s.serve_forever()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
