import { Hono } from "hono";
import { createReadStream } from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { keyToAbsolutePath } from "../lib/local-storage";

// Раздача файлов локального хранилища (lib/local-storage.ts) — self-hosted
// замена платформенных presigned URL. Путь /api/files/* выбран, чтобы роут
// работал и в dev (vite-dev-server проксирует в Hono только /api/*), и в
// проде. Ключи содержат случайный суффикс, поэтому ответ кэшируется надолго.

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".pdf": "application/pdf",
};

const PREFIX = "/api/files/";

// Ключ из URL: pathname у WHATWG URL остаётся percent-encoded, поэтому
// декодируем ровно один раз сами, посегментно. %2F внутри сегмента после
// декодирования станет "/" — не страшно: итоговый ключ всё равно проходит
// проверки assertValidKey (никаких "..") и удерживается внутри storageRoot.
function keyFromUrl(url: string): string | null {
  const pathname = new URL(url).pathname;
  if (!pathname.startsWith(PREFIX)) return null;
  try {
    return pathname
      .slice(PREFIX.length)
      .split("/")
      .map(decodeURIComponent)
      .join("/");
  } catch {
    return null; // битая percent-кодировка
  }
}

export const filesRoutes = new Hono();

filesRoutes.get("/files/*", async (c) => {
  const key = keyFromUrl(c.req.url);
  if (!key) return c.body(null, 400);

  let abs: string;
  try {
    abs = keyToAbsolutePath(key);
  } catch {
    return c.body(null, 404);
  }

  let st;
  try {
    st = await fsp.stat(abs);
  } catch {
    return c.body(null, 404);
  }
  if (!st.isFile()) return c.body(null, 404);

  const ext = path.extname(abs).toLowerCase();
  const stream = Readable.toWeb(createReadStream(abs)) as ReadableStream;
  return c.body(stream, 200, {
    "Content-Type": MIME_BY_EXT[ext] ?? "application/octet-stream",
    "Content-Length": String(st.size),
    // Ключи уникальны на каждую загрузку (случайный суффикс) — содержимое по
    // данному URL не меняется, можно кэшировать агрессивно.
    "Cache-Control": "public, max-age=31536000, immutable",
  });
});
