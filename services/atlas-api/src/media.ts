import { createHmac, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { config } from './config.js';
import { resolveMediaPath } from './story-access.js';

const MIME: Record<string, string> = {
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.aac': 'audio/aac',
  '.json': 'application/json; charset=utf-8',
};

function signature(atlasId: string, audio: string, expires: number): string {
  return createHmac('sha256', config.mediaSecret)
    .update(`${atlasId}\n${audio}\n${expires}`)
    .digest('base64url');
}

export function createMediaUrl(atlasId: string, audio: string): string {
  const expires = Math.floor(Date.now() / 1000) + config.mediaTokenTtlSeconds;
  const sig = signature(atlasId, audio, expires);
  const safeAudio = audio
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/');
  return `${config.publicBaseUrl}/media/${encodeURIComponent(atlasId)}/${safeAudio}?expires=${expires}&sig=${sig}`;
}

function verify(atlasId: string, audio: string, expires: number, sig: string): boolean {
  if (!Number.isFinite(expires) || expires <= Math.floor(Date.now() / 1000)) return false;
  const expected = signature(atlasId, audio, expires);
  const left = Buffer.from(expected);
  const right = Buffer.from(sig);
  return left.length === right.length && timingSafeEqual(left, right);
}

function sendError(res: ServerResponse, status: number, message: string): void {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ error: { code: status, message } }));
}

function parseRange(
  range: string | undefined,
  size: number,
): { start: number; end: number } | null {
  if (!range) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match) return null;
  const [, startText, endText] = match;
  if (!startText && !endText) return null;

  if (!startText) {
    const suffix = Number(endText);
    if (!Number.isFinite(suffix) || suffix <= 0) return null;
    return { start: Math.max(0, size - suffix), end: size - 1 };
  }

  const start = Number(startText);
  const end = endText ? Number(endText) : size - 1;
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start > end) {
    return null;
  }
  return { start, end: Math.min(end, size - 1) };
}

export function serveMedia(
  req: IncomingMessage,
  res: ServerResponse,
  atlasId: string,
  audio: string,
  searchParams: URLSearchParams,
): void {
  const expires = Number(searchParams.get('expires'));
  const sig = searchParams.get('sig') ?? '';
  if (!verify(atlasId, audio, expires, sig)) {
    sendError(res, 403, '媒体链接无效或已过期');
    return;
  }

  let file: string;
  try {
    file = resolveMediaPath(atlasId, audio);
  } catch {
    sendError(res, 400, '媒体路径非法');
    return;
  }

  let stat: fs.Stats;
  try {
    stat = fs.statSync(file);
  } catch {
    sendError(res, 404, '媒体不存在');
    return;
  }
  if (!stat.isFile()) {
    sendError(res, 404, '媒体不存在');
    return;
  }

  const size = stat.size;
  const range = parseRange(req.headers.range, size);
  const start = range?.start ?? 0;
  const end = range?.end ?? size - 1;
  const length = end - start + 1;
  const contentType = MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream';

  const headers: Record<string, string | number> = {
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=0, must-revalidate',
    'Content-Length': length,
    'X-Content-Type-Options': 'nosniff',
  };
  if (range) {
    headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
  }

  res.writeHead(range ? 206 : 200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(file, { start, end }).on('error', () => {
    if (!res.headersSent) sendError(res, 500, '媒体读取失败');
    else res.destroy();
  }).pipe(res);
}
