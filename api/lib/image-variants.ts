import { TRPCError } from "@trpc/server";
import { log } from "./logger";

interface SharpInstance {
  rotate(): SharpInstance;
  clone(): SharpInstance;
  resize(options: { width: number; withoutEnlargement: boolean }): SharpInstance;
  webp(options: { quality: number }): SharpInstance;
  toBuffer(): Promise<Buffer>;
  metadata(): Promise<{ width?: number; height?: number; format?: string }>;
}

type SharpFactory = (input: Uint8Array | Buffer) => SharpInstance;

let sharpPromise: Promise<SharpFactory | null> | null = null;
let warnedMissingSharp = false;

async function loadSharp(): Promise<SharpFactory | null> {
  if (!sharpPromise) {
    sharpPromise = (async () => {
      const pkg = "sharp";
      try {
        const mod = (await import(pkg)) as { default?: SharpFactory } | SharpFactory;
        return typeof mod === "function" ? mod : (mod.default ?? null);
      } catch {
        if (!warnedMissingSharp) {
          warnedMissingSharp = true;
          log.info("sharp is not installed: WebP variants disabled, keeping original photos");
        }
        return null;
      }
    })();
  }
  return sharpPromise;
}

export function sniffImageFormat(bytes: Uint8Array): "jpeg" | "png" | "webp" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) return "png";
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) return "webp";
  return null;
}

export function assertValidImageBytes(bytes: Uint8Array, maxBytes = 10 * 1024 * 1024): void {
  if (bytes.byteLength === 0 || bytes.byteLength > maxBytes) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Файл пустой или превышает допустимый размер" });
  }
  if (!sniffImageFormat(bytes)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Допустимы только изображения JPEG, PNG или WebP" });
  }
}

export interface GeneratedVariants {
  web: { key: string; bytes: Uint8Array };
  thumb: { key: string; bytes: Uint8Array };
}

export async function buildWebpVariants(
  bytes: Uint8Array,
  baseKey: string,
): Promise<GeneratedVariants | null> {
  const sharp = await loadSharp();
  if (!sharp) return null;

  const image = sharp(bytes).rotate();
  const meta = await image.metadata();
  if ((meta.width ?? 0) > 8000 || (meta.height ?? 0) > 8000) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Слишком большое разрешение изображения (максимум 8000 px)" });
  }

  const dot = baseKey.lastIndexOf(".");
  const stem = dot > 0 ? baseKey.slice(0, dot) : baseKey;
  const webBytes = await image.clone().resize({ width: 1280, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  const thumbBytes = await image.clone().resize({ width: 400, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();

  return {
    web: { key: `${stem}-web.webp`, bytes: new Uint8Array(webBytes) },
    thumb: { key: `${stem}-thumb.webp`, bytes: new Uint8Array(thumbBytes) },
  };
}
