// ─── AI 解读客户端（fork 专属新增，静态站可用）────────────────────────
// 背景：开源版不含后端 /api/interpret、/api/heming，GitHub Pages 静态导出
// 也跑不了服务端路由。本模块让浏览器直接调用 OpenAI 兼容的模型服务
// （默认 AMD TokenLab 免费 API，也支持 Ant Ling），把原来的服务端 SSE
// （data: {"delta":{"text":...}}）在客户端原样复现出来，所以排盘页、
// 合盘页原来的流式渲染代码不用改。
//
// API Key 只保存在本浏览器 localStorage（key: ziwei-ai-settings-v1），
// 除调用所选模型服务商外不发往任何地方；仓库里不含任何 Key。

import type { ZiweiChart } from '@/lib/ziwei/types';
import { STEMS, BRANCHES } from '@/lib/ziwei/constants';
import { detectPatterns } from '@/lib/ziwei/patterns';
import { HEMING_METHODOLOGY } from '@/lib/ziwei/heming-knowledge';

// ─── 服务商 ─────────────────────────────────────────────────────────
export type AiProviderId = 'tokenlab' | 'antling';

export interface AiProvider {
  id: AiProviderId;
  label: string;
  baseUrl: string;
  defaultModel: string;
  /** 在哪申请 Key（给用户看的说明文字） */
  keyHint: string;
}

export const AI_PROVIDERS: Record<AiProviderId, AiProvider> = {
  tokenlab: {
    id: 'tokenlab',
    label: 'AMD TokenLab（免费）',
    baseUrl: 'https://api.tokenlab.amd.com/v1',
    defaultModel: 'DeepSeek-V4.1-Flash',
    keyHint:
      'AMD AI 开发者计划免费 API，每把 Key 10 点、30 天有效，可在 TokenLab 控制台免费申请或续期。',
  },
  antling: {
    id: 'antling',
    label: 'Ant Ling（免费）',
    baseUrl: 'https://api.ant-ling.com/v1',
    defaultModel: 'Ling-3.2-flash',
    keyHint: 'Ant Ling 免费模型服务，在其控制台申请 API Key。',
  },
};

export interface AiSettings {
  provider: AiProviderId;
  apiKey: string;
  model: string;
}

const STORAGE_KEY = 'ziwei-ai-settings-v1';

export function getAiSettings(): AiSettings | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AiSettings>;
    if (!parsed.apiKey || typeof parsed.apiKey !== 'string') return null;
    const provider: AiProviderId =
      parsed.provider === 'antling' ? 'antling' : 'tokenlab';
    return {
      provider,
      apiKey: parsed.apiKey.trim(),
      model: (parsed.model ?? '').trim() || AI_PROVIDERS[provider].defaultModel,
    };
  } catch {
    return null;
  }
}

export function hasAiSettings(): boolean {
  return getAiSettings() !== null;
}

export function saveAiSettings(settings: AiSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* localStorage 不可用时静默失败 */
  }
}

export function clearAiSettings(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

// ─── 命盘序列化（给模型的上下文）─────────────────────────────────────
const SIHUA_PINYIN: Record<string, string> = {
  禄: 'Lu 禄',
  权: 'Quan 权',
  科: 'Ke 科',
  忌: 'Ji 忌',
};

function palaceLine(p: ZiweiChart['palaces'][number]): string {
  const ganzhi = `${STEMS[p.stem] ?? ''}${BRANCHES[p.branch] ?? ''}`;
  const majors = p.stars
    .filter((s) => s.type === 'major')
    .map(
      (s) =>
        `${s.name}${s.brightnessRaw ? `(${s.brightnessRaw})` : ''}${s.siHua ? `化${s.siHua}` : ''}`,
    )
    .join('、');
  const others = p.stars
    .filter((s) => s.type !== 'major')
    .map((s) => `${s.name}${s.siHua ? `化${s.siHua}` : ''}`)
    .join('、');
  const self = (p.selfSihua ?? [])
    .map(
      (m) => `${m.starName}自化${m.siHua}(${SIHUA_PINYIN[m.siHua] ?? m.siHua})`,
    )
    .join('、');
  const marks = [
    p.isMingGong && p.name !== '命宫' ? '命宫' : '',
    p.isShenGong ? '身宫' : '',
    p.isCurrentDaXian ? '当前大限宫' : '',
  ]
    .filter(Boolean)
    .join('、');
  const stars =
    majors ||
    (p.isEmpty
      ? `空宫，借对宫${p.borrowedFromName ?? ''}主星：${(p.borrowedStars ?? []).join('、')}`
      : '无主星');
  return `${p.name} ${ganzhi}${marks ? `（${marks}）` : ''}：主星 ${stars}${others ? `；辅星/煞星/吉星 ${others}` : ''}${self ? `；${self}` : ''}${p.daXianAge ? `；大限 ${p.daXianAge[0]}-${p.daXianAge[1]}岁` : ''}`;
}

export function buildChartContext(chart: ZiweiChart): string {
  const b = chart.birthInfo;
  const lunar = chart.lunarInfo;
  const fourPillars = lunar.fourPillars?.join(' ') ?? '';
  const mingPalace = chart.palaces.find(
    (p) => p.branch === chart.mingGongBranch,
  );
  const shenPalace = chart.palaces.find(
    (p) => p.branch === chart.shenGongBranch,
  );
  const currentDaXian = chart.daXians[chart.currentDaXianIndex];
  const patterns = detectPatterns(chart);

  const lines: string[] = [
    '命盘基本信息：',
    `性别：${b.gender === 'male' ? '男' : '女'}；公历生日：${b.year}年${b.month}月${b.day}日（${BRANCHES[b.hour] ?? ''}时）；出生地：${[b.province, b.city].filter(Boolean).join('') || '未填'}`,
    `农历：${lunar.lunarYear}年${Math.abs(lunar.lunarMonth)}月${lunar.lunarDay}日${lunar.isLeapMonth ? '（闰月）' : ''}；四柱：${fourPillars}`,
    `五行局：${chart.wuxingJuName}；命宫：${mingPalace?.name ?? ''}（${BRANCHES[chart.mingGongBranch] ?? ''}）；身宫：${shenPalace?.name ?? ''}（${BRANCHES[chart.shenGongBranch] ?? ''}）；命主：${chart.mingZhu ?? '—'}；身主：${chart.shenZhu ?? '—'}`,
    `当前年龄：${chart.currentAge}岁；当前大限：${currentDaXian ? `${currentDaXian.palaceName} ${currentDaXian.startAge}-${currentDaXian.endAge}岁${currentDaXian.siHua ? `，大限四化：${currentDaXian.siHua.lu}化禄、${currentDaXian.siHua.quan}化权、${currentDaXian.siHua.ke}化科、${currentDaXian.siHua.ji}化忌` : ''}` : '—'}`,
    '',
    '十二宫：',
    ...chart.palaces.map(palaceLine),
  ];

  if (patterns.length > 0) {
    lines.push('', '已检出的格局：');
    for (const pat of patterns) {
      lines.push(
        `- ${pat.name}（${pat.level}）：${pat.description}${pat.palaces.length > 0 ? `；涉及：${pat.palaces.join('、')}` : ''}`,
      );
    }
  }

  return lines.join('\n');
}

// ─── 系统提示词 ─────────────────────────────────────────────────────
const SHARED_RULES = `规则：
- 只依据下面给出的命盘数据解读，不编造盘上没有的星曜、格局或事件；不确定的地方明说“盘上没有显示”。
- 命理专名保留中文，首次出现时附拼音+英文，例如 Tian Tong 天同、Tai Yin 太阴、Hua Lu 化禄。
- 回答用中文，语气平实，不说空话套话；按用户要求的结构输出，没有要求结构时分段简述。
- 引用倪海厦观点时注明是其观点；涉及健康、投资的内容只作参考提醒，不作医疗或投资建议。`;

export const INTERPRET_SYSTEM = `你是倪海厦《天纪》体系的紫微斗数命理师，精通三合派断法：看命先看命宫三方四正，看婚姻必同时看夫妻宫与福德宫，看事业以官禄宫为主、财帛宫为辅，看健康以疾厄宫结合子午流注。
${SHARED_RULES}`;

export const HEMING_SYSTEM = `你是倪海厦《天纪》体系的紫微斗数合盘分析师，精通三合派合盘断法。
${HEMING_METHODOLOGY}
${SHARED_RULES}
- 合盘只谈双方命盘的互动与缘分，不对单方命盘做与合盘无关的展开；涉及亲密关系的内容只做理论层面的性格与相处分析。`;

// ─── 错误类型 ─────────────────────────────────────────────────────
export class AiError extends Error {
  code:
    | 'no-key'
    | 'unauthorized'
    | 'rate-limited'
    | 'network'
    | 'bad-response'
    | 'provider-error';
  constructor(code: AiError['code'], message: string) {
    super(message);
    this.code = code;
  }
}

const NO_KEY_MESSAGE =
  '还没有设置 API Key。点右上角⚙设置，粘贴你的免费模型 Key 即可使用 AI 解读（Key 只保存在本浏览器，不会上传）。';

// ─── 流式调用（OpenAI 兼容 SSE → 旧版 SSE 转发）────────────────────
interface StreamOptions {
  system: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
  settings?: AiSettings | null;
  /** 测试时注入的 fetch 替代品 */
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}

async function streamProvider(opts: StreamOptions): Promise<Response> {
  const settings = opts.settings ?? getAiSettings();
  if (!settings) throw new AiError('no-key', NO_KEY_MESSAGE);
  const provider = AI_PROVIDERS[settings.provider];
  const fetchFn = opts.fetchImpl ?? fetch;

  let res: globalThis.Response;
  try {
    res = await fetchFn(`${provider.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.apiKey}`,
      },
      body: JSON.stringify({
        model: settings.model,
        messages: [{ role: 'system', content: opts.system }, ...opts.messages],
        stream: true,
        temperature: 0.7,
        max_tokens: 4096,
      }),
      signal: opts.signal,
    });
  } catch {
    throw new AiError('network', '网络请求失败，请检查网络后重试。');
  }

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new AiError(
        'unauthorized',
        'API Key 无效或已过期，请在⚙设置里检查 Key 是否粘贴正确。',
      );
    }
    if (res.status === 429) {
      throw new AiError(
        'rate-limited',
        '模型当前满载或触发限流，稍后再试，或在⚙设置里换个模型。',
      );
    }
    let detail = '';
    try {
      const errJson = (await res.json()) as { error?: { message?: string } };
      detail = errJson?.error?.message ?? '';
    } catch {
      /* ignore */
    }
    throw new AiError(
      'provider-error',
      `模型服务返回错误（${res.status}）${detail ? `：${detail}` : '，请稍后重试。'}`,
    );
  }
  if (!res.body)
    throw new AiError('bad-response', '模型服务没有返回数据流，请稍后重试。');

  // 把服务商的 OpenAI 格式 SSE 逐块转成旧版格式，供页面原有解析代码使用。
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      const emit = (text: string) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ delta: { text } })}\n\n`),
        );
      };
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';
          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith('data:')) continue;
            const data = line.slice(5).trim();
            if (data === '[DONE]') {
              controller.enqueue(encoder.encode('data: [DONE]\n\n'));
              controller.close();
              return;
            }
            try {
              const parsed = JSON.parse(data) as {
                choices?: { delta?: { content?: string } }[];
              };
              const content = parsed.choices?.[0]?.delta?.content ?? '';
              if (content) emit(content);
            } catch {
              /* 跳过无法解析的行 */
            }
          }
        }
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      } catch {
        controller.error(new Error('stream-interrupted'));
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

// ─── 对页面暴露的旧版接口（URL 与请求体格式保持不变）─────────────────
export async function aiFetch(
  url: string,
  init?: RequestInit,
  overrides?: { settings?: AiSettings | null; fetchImpl?: typeof fetch },
): Promise<Response> {
  let body: Record<string, unknown> = {};
  try {
    body = init?.body
      ? (JSON.parse(init.body as string) as Record<string, unknown>)
      : {};
  } catch {
    /* ignore */
  }

  if (url === '/api/interpret') {
    const chart = body.chart as ZiweiChart;
    const messages = body.messages as {
      role: 'user' | 'assistant';
      content: string;
    }[];
    const system = `${INTERPRET_SYSTEM}\n\n以下是命主的完整命盘数据（以此为准解读）：\n${buildChartContext(chart)}`;
    return streamProvider({
      system,
      messages,
      settings: overrides?.settings,
      fetchImpl: overrides?.fetchImpl,
    });
  }

  if (url === '/api/heming') {
    const chartA = body.chartA as ZiweiChart;
    const chartB = body.chartB as ZiweiChart;
    const question = (body.question as string | undefined) ?? '';
    const system = `${HEMING_SYSTEM}\n\n甲方命盘：\n${buildChartContext(chartA)}\n\n乙方命盘：\n${buildChartContext(chartB)}`;
    const messages = [
      {
        role: 'user' as const,
        content:
          question.trim() ||
          '请按合盘框架给出完整合盘分析：缘分匹配度、感情走向、相处建议。',
      },
    ];
    return streamProvider({
      system,
      messages,
      settings: overrides?.settings,
      fetchImpl: overrides?.fetchImpl,
    });
  }

  throw new Error(`未知的 AI 接口：${url}`);
}

// ─── 连接测试（设置弹窗用）──────────────────────────────────────────
export async function testAiConnection(
  settings: AiSettings,
): Promise<{ ok: boolean; message: string }> {
  const provider = AI_PROVIDERS[settings.provider];
  try {
    const res = await fetch(`${provider.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.apiKey}`,
      },
      body: JSON.stringify({
        model: settings.model,
        messages: [{ role: 'user', content: '你好，请只回“通”一个字。' }],
        stream: false,
        max_tokens: 16,
      }),
    });
    if (res.ok) return { ok: true, message: '连接成功，Key 有效。' };
    if (res.status === 401 || res.status === 403)
      return { ok: false, message: 'Key 无效或已过期，请检查后重新粘贴。' };
    if (res.status === 429)
      return { ok: false, message: '模型当前满载或限流，稍后再试。' };
    return { ok: false, message: `服务返回 ${res.status}，请稍后重试。` };
  } catch {
    return { ok: false, message: '网络请求失败，请检查网络后重试。' };
  }
}
