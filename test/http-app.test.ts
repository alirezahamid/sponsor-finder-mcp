import { afterEach, describe, expect, it, vi } from 'vitest';

import { app } from '../src/entry/http-app.js';

const env = {
  SPONSORFINDER_API_KEY: 'test-key',
  SPONSORFINDER_API_BASE: 'https://api.test',
};

const toolsCall = JSON.stringify({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: { name: 'get_register_info', arguments: {} },
});

function post(headers: Record<string, string>, body = toolsCall) {
  return app.request('/mcp', { method: 'POST', headers, body }, env);
}

describe('http app error handling', () => {
  afterEach(() => vi.restoreAllMocks());

  it('returns the transport 4xx instead of a blanket 500', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await post({
      'content-type': 'text/plain',
      accept: 'application/json, text/event-stream',
    });
    expect(res.status).toBe(415);
    const body = (await res.json()) as { error: { message: string } };
    expect(body.error.message).toContain('Content-Type');
  });

  it('logs the status and the JSON-RPC reason of a transport rejection', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await post({
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'mcp-protocol-version': '1999-01-01',
    });
    expect(res.status).toBe(404);
    const line = JSON.parse(String(log.mock.calls[0]?.[0])) as Record<string, unknown>;
    expect(line).toMatchObject({ msg: 'http_rejected', status: 404 });
    expect(String(line.reason)).toContain('Unsupported protocol version');
  });
});
