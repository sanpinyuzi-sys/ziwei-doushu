/**
 * AI 解读客户端回归：lib/ai/client 把服务商的 OpenAI 格式 SSE
 * （data: {"choices":[{"delta":{"content":...}}]}）逐块转成页面原有的
 * 旧版格式（data: {"delta":{"text":...}}），字节在任意位置切断都不能
 * 丢字、乱序或漏掉 [DONE]。同时覆盖：请求发往所选服务商、系统提示词
 * 带上命盘上下文、无 Key 时报 no-key、401 时报 unauthorized。
 *
 * lib/ai/client 经 lib/ziwei/patterns 引用 `server-only`，tsx 在 Node
 * 里解析不到该包，按 patterns-sihua-bonus.test.ts 的做法在 CJS 加载器
 * 里返回空模块，并动态 import 客户端模块。
 */
import assert from 'node:assert/strict';
import Module from 'node:module';
import { generateChart } from '../../lib/ziwei/algorithm';

const moduleWithLoad = Module as unknown as {
  _load(id: string, parent: unknown, isMain: boolean): unknown;
};
const originalLoad = moduleWithLoad._load;
moduleWithLoad._load = function (id, parent, isMain) {
  if (id === 'server-only') return {};
  return originalLoad.call(this, id, parent, isMain);
};

const SETTINGS = {
  provider: 'tokenlab' as const,
  apiKey: 'test-key',
  model: 'DeepSeek-V4.1-Flash',
};

/** 按页面原有的旧版 SSE 解析方式消费 aiFetch 返回的 Response。 */
async function consumeOldSse(res: Response): Promise<string> {
  assert.ok(res.ok);
  assert.ok(res.body);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let pending = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    pending += decoder.decode(value, { stream: true });
    const lines = pending.split('\n');
    pending = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const data = line.slice(6);
      if (data === '[DONE]') return text;
      text += (JSON.parse(data) as { delta: { text: string } }).delta.text;
    }
  }
  return text;
}

async function main() {
  const { aiFetch, AiError } = await import('../../lib/ai/client');
  const chart = generateChart({
    year: 1990,
    month: 5,
    day: 15,
    hour: 4,
    gender: 'male',
  });
  const body = JSON.stringify({
    chart,
    messages: [{ role: 'user', content: '请生成命格总览' }],
  });

  // 服务商侧的 OpenAI 格式 SSE（整段文本 + [DONE]）
  const providerText =
    'data: {"choices":[{"delta":{"content":"你好"}}]}\n\n' +
    'data: {"choices":[{"delta":{"content":"世界"}}]}\n\n' +
    'data: [DONE]\n\n';
  const bytes = new TextEncoder().encode(providerText);

  for (let cut = 0; cut <= bytes.length; cut++) {
    const seen: { url: string; init: RequestInit }[] = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      seen.push({ url, init });
      const chunks = [bytes.slice(0, cut), bytes.slice(cut)].filter(
        (c) => c.length > 0,
      );
      return new Response(
        new ReadableStream({
          start(controller) {
            for (const chunk of chunks) controller.enqueue(chunk);
            controller.close();
          },
        }),
        { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
      );
    }) as typeof fetch;

    const res = await aiFetch(
      '/api/interpret',
      { method: 'POST', body },
      { settings: SETTINGS, fetchImpl },
    );
    assert.equal(await consumeOldSse(res), '你好世界', `byte split ${cut}`);

    // 只在第一次切分时断言请求内容（每次切分请求都相同）
    if (cut === 0) {
      assert.equal(seen.length, 1);
      assert.equal(
        seen[0].url,
        'https://api.tokenlab.amd.com/v1/chat/completions',
      );
      const sent = JSON.parse(seen[0].init.body as string) as {
        model: string;
        stream: boolean;
        messages: { role: string; content: string }[];
      };
      assert.equal(sent.model, 'DeepSeek-V4.1-Flash');
      assert.equal(sent.stream, true);
      assert.equal(sent.messages[0].role, 'system');
      assert.match(
        sent.messages[0].content,
        /天机/,
        '系统提示词应包含命宫主星',
      );
      assert.match(
        sent.messages[0].content,
        /命盘基本信息/,
        '系统提示词应包含命盘上下文',
      );
      assert.match(
        sent.messages[0].content,
        /倪海厦/,
        '系统提示词应锚定倪海厦体系',
      );
    }
  }

  // 逐字节切分：多字节汉字在任意字节位断开也不能乱码
  const byteChunks = Array.from(bytes, (byte) => Uint8Array.of(byte));
  {
    const fetchImpl = (async () => {
      return new Response(
        new ReadableStream({
          start(controller) {
            for (const chunk of byteChunks) controller.enqueue(chunk);
            controller.close();
          },
        }),
        { status: 200 },
      );
    }) as typeof fetch;
    const res = await aiFetch(
      '/api/interpret',
      { method: 'POST', body },
      { settings: SETTINGS, fetchImpl },
    );
    assert.equal(await consumeOldSse(res), '你好世界');
  }

  // 无 Key（Node 里没有 localStorage）→ no-key
  await assert.rejects(
    aiFetch('/api/interpret', { method: 'POST', body }),
    (e: unknown) => e instanceof AiError && e.code === 'no-key',
  );

  // 服务商 401 → unauthorized
  {
    const fetchImpl = (async () => {
      return new Response(JSON.stringify({ error: { message: 'bad key' } }), {
        status: 401,
      });
    }) as typeof fetch;
    await assert.rejects(
      aiFetch(
        '/api/interpret',
        { method: 'POST', body },
        { settings: SETTINGS, fetchImpl },
      ),
      (e: unknown) => e instanceof AiError && e.code === 'unauthorized',
    );
  }

  console.log('AI client stream regressions passed');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
