import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

type AuditCheck = {
  label: string;
  passed: boolean;
};

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function extractTitle(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match ? match[1].replace(/\s+/g, ' ').trim() : '';
}

function extractMetaDescription(html: string): string {
  const m1 = html.match(
    /<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i
  );
  if (m1?.[1]) return m1[1].replace(/\s+/g, ' ').trim();

  const m2 = html.match(
    /<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["'][^>]*>/i
  );
  return m2?.[1] ? m2[1].replace(/\s+/g, ' ').trim() : '';
}

function countH1(html: string): number {
  const matches = html.match(/<h1\b[^>]*>/gi);
  return matches ? matches.length : 0;
}

function checkImagesAlt(html: string): { total: number; missingAlt: number } {
  const imgs = html.match(/<img\b[^>]*>/gi) || [];
  let missingAlt = 0;
  for (const img of imgs) {
    const altMatch = img.match(/\balt=["']([\s\S]*?)["']/i);
    if (!altMatch || !altMatch[1].trim()) {
      missingAlt += 1;
    }
  }
  return { total: imgs.length, missingAlt };
}

async function fetchHtml(url: string, timeoutMs = 10000): Promise<{ ok: boolean; status?: number; html?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      cache: 'no-store',
      redirect: 'follow',
    });
    if (!res.ok) {
      return { ok: false, status: res.status };
    }
    const html = await res.text();
    return { ok: true, status: res.status, html };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { url?: string };
    const targetUrl = normalizeUrl(body?.url || '');

    let parsed: URL;
    try {
      parsed = new URL(targetUrl);
    } catch {
      return NextResponse.json(
        { error: 'Please enter a valid website URL (e.g. https://example.com).' },
        { status: 400 }
      );
    }

    const isHttps = parsed.protocol === 'https:';
    const isLocal =
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname.endsWith('.local');

    const checks: AuditCheck[] = [
      {
        label: isLocal
          ? `Local host URL (${parsed.hostname}) — enable HTTPS when deployed`
          : `HTTPS protocol configured (${isHttps ? 'Yes' : 'No'})`,
        passed: isHttps || isLocal,
      },
    ];

    let fetched = await fetchHtml(parsed.toString(), 10000);
    let auditedLabel = parsed.hostname;

    if (!fetched.ok || !fetched.html) {
      const hostHeader = req.headers.get('host') || 'localhost:3000';
      const proto = hostHeader.includes('localhost') || hostHeader.includes('127.0.0.1') ? 'http' : 'https';
      const localOrigin = `${proto}://${hostHeader}`;
      const localFallback = await fetchHtml(`${localOrigin}/`, 8000);

      if (localFallback.ok && localFallback.html) {
        fetched = localFallback;
        auditedLabel = `${parsed.hostname} (via ${hostHeader})`;
        checks.push({
          label: `${parsed.hostname} not live on DNS yet — scanned ${hostHeader} instead`,
          passed: true,
        });
      } else {
        checks.push({
          label: `Could not reach ${parsed.hostname} or local server`,
          passed: false,
        });
        return NextResponse.json({
          url: parsed.toString(),
          score: 25,
          checks,
        });
      }
    } else {
      checks.push({
        label: `Live HTML fetched from ${auditedLabel} (HTTP ${fetched.status || 200})`,
        passed: true,
      });
    }

    const html = fetched.html || '';

    const title = extractTitle(html);
    const titleValid = title.length >= 15 && title.length <= 70;
    checks.push({
      label: title
        ? `Title tag: "${title.slice(0, 38)}${title.length > 38 ? '…' : ''}" (${title.length} chars)`
        : 'Missing <title> tag on page',
      passed: titleValid,
    });

    const description = extractMetaDescription(html);
    const descValid = description.length >= 50 && description.length <= 165;
    checks.push({
      label: description
        ? `Meta description found (${description.length} chars)`
        : 'Missing or empty meta description',
      passed: descValid,
    });

    const h1Count = countH1(html);
    checks.push({
      label:
        h1Count === 1
          ? 'Single H1 heading properly used'
          : `H1 heading count: ${h1Count} (recommended: 1)`,
      passed: h1Count === 1,
    });

    const imgStats = checkImagesAlt(html);
    checks.push({
      label:
        imgStats.total === 0
          ? 'No <img> tags found on page'
          : imgStats.missingAlt === 0
            ? `All ${imgStats.total} images have alt text`
            : `${imgStats.missingAlt} of ${imgStats.total} images missing alt text`,
      passed: imgStats.missingAlt === 0,
    });

    const passedCount = checks.filter((c) => c.passed).length;
    const score = Math.min(
      100,
      Math.max(20, Math.round((passedCount / checks.length) * 100))
    );

    return NextResponse.json({
      url: parsed.toString(),
      score,
      checks,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : 'Failed to analyze website SEO.',
      },
      { status: 500 }
    );
  }
}