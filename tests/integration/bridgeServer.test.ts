import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { spawn, ChildProcess } from 'node:child_process';
import http from 'node:http';
import { WebSocket } from 'ws';

const TEST_PORT = 3099;
let proc: ChildProcess;

function httpReq(path: string, method = 'GET', body?: string): Promise<{ status: number; data: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { hostname: '127.0.0.1', port: TEST_PORT, path, method, headers: body ? { 'Content-Type': 'application/json' } : {} },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => resolve({ status: res.statusCode ?? 500, data }));
      }
    );
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

beforeAll(async () => {
  proc = spawn('./node_modules/.bin/tsx', ['server/index.ts'], {
    env: { ...process.env, PORT: String(TEST_PORT) },
    stdio: 'ignore'
  });

  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    try {
      const res = await httpReq('/tts');
      if (res.status === 400) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Server startup timeout');
}, 10000);

afterAll(() => {
  proc?.kill('SIGTERM');
});

describe('HTTP & WebSocket Bridge Server', () => {
  it('returns 400 when POST /speak is missing text', async () => {
    const res = await httpReq('/speak', 'POST', JSON.stringify({}));
    expect(res.status).toBe(400);
  });

  it('broadcasts valid POST /speak payloads to WebSocket clients', async () => {
    const ws = new WebSocket('ws://127.0.0.1:' + TEST_PORT);
    await new Promise<void>((resolve) => ws.on('open', () => resolve()));

    const msgPromise = new Promise<any>((resolve) => {
      ws.on('message', (raw) => resolve(JSON.parse(String(raw))));
    });

    const res = await httpReq('/speak', 'POST', JSON.stringify({ text: 'Testing bridge broadcast', interrupt: true }));
    expect(res.status).toBe(200);

    const received = await msgPromise;
    expect(received.type).toBe('speak');
    expect(received.text).toBe('Testing bridge broadcast');
    ws.close();
  });

  it('returns 400 when GET /tts is missing text query param', async () => {
    const res = await httpReq('/tts');
    expect(res.status).toBe(400);
  });
});
