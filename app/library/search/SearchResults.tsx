/**
 * /library/search?q=xxx — 搜索结果（客户端部分）
 *
 * GitHub Pages 是纯静态导出，服务端读不到 searchParams，所以搜索改在
 * 浏览器里做：用 useSearchParams 读 q，再调 lib/classics 的纯函数查。
 * 外层 page.tsx 仍是服务端组件（保留 metadata），这里用 Suspense 包起来，
 * 构建时先渲染 fallback，运行时再按实际 q 出结果。
 */
'use client';

import Link from 'next/link';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { searchClassics, getParagraphById } from '@/lib/classics';

function SearchBody() {
  const searchParams = useSearchParams();
  const q = searchParams.get('q')?.trim() || '';
  const hits = q ? searchClassics(q, 50) : [];

  return (
    <>
      <div className="text-center mb-10">
        <div style={{ fontSize: '13px', color: 'var(--tx-3)', letterSpacing: '0.15em', marginBottom: '4px' }}>
          搜索关键词
        </div>
        <h1 style={{ fontSize: 'clamp(22px, 3.5vw, 32px)', fontWeight: 700, color: 'var(--tx-0)', letterSpacing: '0.1em' }}>
          「{q || '（空）'}」
        </h1>
        <div style={{ fontSize: '12px', color: 'var(--tx-3)', marginTop: '8px' }}>
          共找到 <strong style={{ color: 'var(--ac)' }}>{hits.length}</strong> 条古籍原文匹配
        </div>
      </div>

      {hits.length === 0 ? (
        <div style={{
          background: 'var(--bg-card)',
          padding: '40px 20px',
          borderRadius: '12px',
          textAlign: 'center',
          color: 'var(--tx-2)',
          border: '1px solid rgba(184,146,42,0.15)',
        }}>
          <div style={{ fontSize: '40px', marginBottom: '12px', opacity: 0.4 }}>📜</div>
          {q ? (
            <>
              <div style={{ fontSize: '14px', marginBottom: '6px' }}>暂未在已收录古籍中找到这个关键词</div>
              <div style={{ fontSize: '11px', color: 'var(--tx-3)', lineHeight: 1.7 }}>
                我们持续补充内容中。可尝试搜索：<br />
                <span style={{ color: 'var(--ac)' }}>七杀朝斗 / 双禄朝垣 / 化忌 / 紫微 / 命宫 / 机月同梁</span>
              </div>
            </>
          ) : (
            <div style={{ fontSize: '13px' }}>请输入要搜索的关键词</div>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {hits.map((hit, i) => {
            const ctx = getParagraphById(hit.paragraphId);
            const chapterIdx = ctx?.chapterIdx ?? 0;
            return (
              <Link
                key={i}
                href={`/library/${hit.bookSlug}/${chapterIdx}#${hit.paragraphId}`}
                style={{
                  display: 'block',
                  background: 'var(--bg-card)',
                  padding: '16px 20px',
                  borderRadius: '10px',
                  border: '1px solid rgba(184,146,42,0.18)',
                  textDecoration: 'none',
                  color: 'inherit',
                  transition: 'border-color 0.15s',
                }}
              >
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '11px',
                  color: 'var(--tx-3)',
                  marginBottom: '8px',
                  letterSpacing: '0.1em',
                }}>
                  <span style={{ color: 'var(--ac)', fontWeight: 600 }}>《{hit.bookTitle}》</span>
                  <span style={{ opacity: 0.5 }}>·</span>
                  <span>{hit.chapterTitle}</span>
                </div>
                <div
                  style={{
                    fontSize: '14px',
                    color: 'var(--tx-0)',
                    lineHeight: 1.9,
                    letterSpacing: '0.02em',
                  }}
                  dangerouslySetInnerHTML={{ __html: hit.snippet }}
                />
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}

export default function SearchResults() {
  return (
    <Suspense fallback={<div style={{ textAlign: 'center', color: 'var(--tx-2)', fontSize: '13px' }}>搜索中…</div>}>
      <SearchBody />
    </Suspense>
  );
}
