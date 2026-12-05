import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import {
  StorageError,
  type DeleteFilesResult,
  type FileMeta,
  type ListFilesResult,
  type PresignedUrlResult,
  type UploadFileInput,
  type UploadResult,
} from "./storage";

// Локальный дисковый бэкенд хранилища фото — замена платформенного
// AgentGW OSS для self-hosted развёртывания (VPS), где KIMI_* переменные
// не выдаются. Повторяет интерфейс Storage (lib/storage.ts) в части,
// используемой сайтом: uploadFile / getPresignedUrl(s) / deleteFile.
//
// Ключи те же, что отдаёт платформенный SDK («cottages/42/feed-….jpg»),
// поэтому строки cottage_photos.url = «storage://<key>» остаются валидными
// при смене бэкенда. Файлы лежат в STORAGE_DIR (по умолчанию ./uploads,
// вне dist — сборка их не затирает), раздаются роутом GET /api/files/*.
// «Presigned URL» здесь — постоянный относительный путь /api/files/<key>,
// без истечения: подписывать нечего, доступ регулируется тем, что key
// неугадываем (8-значный случайный суффикс, как у платформенного SDK).

const KEY_MAX_BYTES = 512;

export function storageRoot(): string {
  const dir = process.env.STORAGE_DIR || "uploads";
  return path.resolve(process.cwd(), dir);
}

function assertValidKey(key: string): void {
  const bytes = new TextEncoder().encode(key).length;
  if (!key || bytes > KEY_MAX_BYTES) {
    throw new StorageError("STORAGE_INVALID_INPUT", `key пустой или длиннее ${KEY_MAX_BYTES} байт`, false);
  }
  if (key.startsWith("/") || key.includes("//") || key.includes("\\")) {
    throw new StorageError("STORAGE_INVALID_INPUT", "key не может начинаться с / и содержать // или \\", false);
  }
  if (key.split("/").includes("..")) {
    throw new StorageError("STORAGE_INVALID_INPUT", "key не может содержать ..", false);
  }
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f]/.test(key)) {
    throw new StorageError("STORAGE_INVALID_INPUT", "key содержит управляющие символы", false);
  }
}

/** Абсолютный путь файла по ключу с гарантией, что он внутри storageRoot. */
export function keyToAbsolutePath(key: string): string {
  assertValidKey(key);
  const root = storageRoot();
  const abs = path.resolve(root, key);
  if (abs !== root && !abs.startsWith(root + path.sep)) {
    throw new StorageError("STORAGE_INVALID_INPUT", "key вне каталога хранилища", false);
  }
  return abs;
}

// Windows не переваривает <>:"|?* и завершающие точки/пробелы в именах;
// платформенный SDK такое пропускает, поэтому чистим сегменты при записи,
// чтобы ключ оставался переносимым между бэкендами и ФС.
function sanitizeSegment(seg: string): string {
  const cleaned = seg
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"|?*\u0000-\u001f]/g, "_")
    .replace(/[. ]+$/, "");
  return cleaned || "_";
}

function randomSuffix8(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Та же схема, что у платформенного SDK: суффикс -a1b2c3d4 перед расширением. */
function uniqueKey(fileName: string): string {
  const segments = fileName.split("/").filter(Boolean).map(sanitizeSegment);
  const base = segments.pop() ?? "file";
  const dot = base.lastIndexOf(".");
  const suffix = randomSuffix8();
  const name = dot <= 0 ? `${base}-${suffix}` : `${base.slice(0, dot)}-${suffix}${base.slice(dot)}`;
  return [...segments, name].join("/");
}

export function localFileUrl(key: string): string {
  return `/api/files/${key.split("/").map(encodeURIComponent).join("/")}`;
}

export const localDiskStorage = {
  async uploadFile(input: UploadFileInput): Promise<UploadResult> {
    const body =
      typeof input.fileContent === "string"
        ? new TextEncoder().encode(input.fileContent)
        : input.fileContent;
    if (body.byteLength === 0) {
      throw new StorageError("STORAGE_INVALID_INPUT", "пустой файл", false);
    }
    const key = uniqueKey(input.fileName);
    const abs = keyToAbsolutePath(key);
    await fsp.mkdir(path.dirname(abs), { recursive: true });
    await fsp.writeFile(abs, body);
    return {
      key,
      fileName: key.slice(key.lastIndexOf("/") + 1),
      size: body.byteLength,
      contentType: input.contentType ?? "application/octet-stream",
      reviewStatus: "active",
    };
  },

  async getPresignedUrl(input: { key: string }): Promise<PresignedUrlResult> {
    assertValidKey(input.key);
    return { key: input.key, url: localFileUrl(input.key) };
  },

  async getPresignedUrls(input: { keys: string[] }): Promise<{
    urls: PresignedUrlResult[];
    failures: { key: string; message: string }[];
  }> {
    return {
      urls: input.keys.map((key) => ({ key, url: localFileUrl(key) })),
      failures: [],
    };
  },

  /** Идемпотентно, как у платформенного SDK: нет файла — считаем удалённым. */
  async deleteFile(input: { fileKey: string }): Promise<boolean> {
    const abs = keyToAbsolutePath(input.fileKey);
    try {
      await fsp.unlink(abs);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    }
    return true;
  },

  async fileExists(input: { fileKey: string }): Promise<boolean> {
    const abs = keyToAbsolutePath(input.fileKey);
    try {
      return (await fsp.stat(abs)).isFile();
    } catch {
      return false;
    }
  },

  async readFile(input: { fileKey: string }): Promise<Uint8Array> {
    const abs = keyToAbsolutePath(input.fileKey);
    try {
      return new Uint8Array(await fsp.readFile(abs));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") {
        throw new StorageError("STORAGE_OBJECT_NOT_FOUND", `нет файла ${input.fileKey}`, false);
      }
      throw e;
    }
  },

  // listFiles сайту не нужен; заглушка — чтобы сигнатуры не расходились молча.
  async listFiles(): Promise<ListFilesResult> {
    throw new StorageError("STORAGE_INVALID_INPUT", "listFiles не поддержан локальным хранилищем", false);
  },
  async headFile(input: { fileKey: string }): Promise<FileMeta> {
    const abs = keyToAbsolutePath(input.fileKey);
    const st = await fsp.stat(abs);
    return {
      key: input.fileKey,
      fileName: path.basename(abs),
      size: st.size,
      contentType: "application/octet-stream",
      lastModified: st.mtime.toISOString(),
      reviewStatus: "active",
    };
  },
  async deleteFiles(input: { fileKeys: string[] }): Promise<DeleteFilesResult> {
    const deleted: string[] = [];
    const failed: { key: string; message: string }[] = [];
    for (const key of input.fileKeys) {
      try {
        await this.deleteFile({ fileKey: key });
        deleted.push(key);
      } catch (e) {
        failed.push({ key, message: e instanceof Error ? e.message : String(e) });
      }
    }
    return { deleted, failed };
  },
};

// Синхронная проверка для раздачи: существует ли файл и это файл.
export function localFileStat(key: string): fs.Stats | null {
  try {
    const abs = keyToAbsolutePath(key);
    const st = fs.statSync(abs);
    return st.isFile() ? st : null;
  } catch {
    return null;
  }
}
