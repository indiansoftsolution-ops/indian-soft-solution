import { NextResponse } from 'next/server';

function normalizeUrl(raw: string) {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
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
        { error: 'Please enter a valid URL (e.g. https://indiansoftsolution.com).' },
        { status: 400 }
      );
    }

    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return NextResponse.json(
        { error: 'Only HTTP and HTTPS URLs are supported.' },
        { status: 400 }
      );
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    const start = performance.now();

    let res: Response;
    let html = '';

    try {
      res = await fetch(parsed.toString(), {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; IndianSoftSolutionSpeedBot/1.0; +https://indiansoftsolution.com)',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        },
        cache: 'no-store',
      });
      html = await res.text();
    } finally {
      clearTimeout(timeoutId);
    }

    const elapsedMs = Math.max(50, Math.round(performance.now() - start));
    const seconds = Math.max(0.1, Number((elapsedMs / 1000).toFixed(1)));
    const bytes = new TextEncoder().encode(html).length;
    const kb = Math.max(1, Math.round(bytes / 1024));

    const scriptCount = (html.match(/<script\b/gi) || []).length;
    const styleLinkCount = (
      html.match(/<link\b[^>]*rel=["']?stylesheet["']?/gi) || []
    ).length;
    const imgCount = (html.match(/<img\b/gi) || []).length;
    const estimatedRequests = Math.max(
      1,
      1 + scriptCount + styleLinkCount + imgCount
    );

    let score = 100;
    if (elapsedMs > 2500) score -= 25;
    else if (elapsedMs > 1200) score -= 12;
    else if (elapsedMs > 600) score -= 5;

    if (kb > 500) score -= 15;
    else if (kb > 200) score -= 7;

    if (estimatedRequests > 45) score -= 10;
    else if (estimatedRequests > 25) score -= 5;

    if (!res.ok) score -= 20;

    const finalScore = Math.max(20, Math.min(100, score));

    return NextResponse.json({
      score: finalScore,
      loadTime: `${seconds}s`,
      pageSize: `${kb} KB`,
      requestsCount: `${estimatedRequests}`,
      statusCode: res.status,
      elapsedMs,
    });
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'AbortError'
        ? 'Request timed out while testing page speed.'
        : 'Could not reach the website to test page speed.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}