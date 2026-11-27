import { NextResponse } from 'next/server';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { xml?: string };
    const xml = typeof body?.xml === 'string' ? body.xml.trim() : '';

    if (!xml || !xml.includes('<urlset')) {
      return NextResponse.json(
        { error: 'Valid XML sitemap content is required.' },
        { status: 400 }
      );
    }

    const publicDir = path.join(process.cwd(), 'public');
    await mkdir(publicDir, { recursive: true });
    await writeFile(path.join(publicDir, 'sitemap.xml'), xml, 'utf8');

    return NextResponse.json({
      saved: true,
      path: '/sitemap.xml',
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Could not write public/sitemap.xml';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}