import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  keyToAbsolutePath,
  localDiskStorage,
  localFileUrl,
  storageRoot,
} from "./local-storage";

// Локальный дисковый бэкенд хранилища (self-hosted замена платформенного
// AgentGW OSS). Лочим: схему ключей как у платформенного SDK, запись/чтение/
// удаление внутри STORAGE_DIR, идемпотентность delete и защиту от выхода
// за пределы каталога.

let tmpDir: string;
let prevStorageDir: string | undefined;

beforeEach(async () => {
  tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), "storage-test-"));
  prevStorageDir = process.env.STORAGE_DIR;
  process.env.STORAGE_DIR = tmpDir;
});

afterEach(async () => {
  if (prevStorageDir === undefined) delete process.env.STORAGE_DIR;
  else process.env.STORAGE_DIR = prevStorageDir;
  await fsp.rm(tmpDir, { recursive: true, force: true });
});

describe("localDiskStorage", () => {
  it("uploadFile пишет файл в STORAGE_DIR и возвращает ключ с суффиксом", async () => {
    const res = await localDiskStorage.uploadFile({
      fileContent: new Uint8Array([1, 2, 3]),
      fileName: "cottages/42/feed-1-0.jpg",
      contentType: "image/jpeg",
    });

    expect(res.key).toMatch(/^cottages\/42\/feed-1-0-[0-9a-f]{8}\.jpg$/);
    expect(res.size).toBe(3);
    expect(res.reviewStatus).toBe("active");

    const onDisk = await fsp.readFile(path.join(tmpDir, "cottages/42", path.basename(res.key)));
    expect([...onDisk]).toEqual([1, 2, 3]);
  });

  it("uploadFile чистит недопустимые для ФС символы в имени", async () => {
    const res = await localDiskStorage.uploadFile({
      fileContent: "data",
      fileName: "cottages/7/фото: дача?.jpg",
    });
    expect(res.key).toMatch(/^cottages\/7\/фото_ дача_-[0-9a-f]{8}\.jpg$/);
    expect(fs.existsSync(keyToAbsolutePath(res.key))).toBe(true);
  });

  it("getPresignedUrl отдаёт стабильный /api/files URL без истечения", async () => {
    const { url, expireTime } = await localDiskStorage.getPresignedUrl({
      key: "cottages/1/feed-2-0-abcd1234.jpg",
    });
    expect(url).toBe("/api/files/cottages/1/feed-2-0-abcd1234.jpg");
    expect(expireTime).toBeUndefined();
  });

  it("getPresignedUrls кодирует не-ASCII сегменты", async () => {
    const { urls, failures } = await localDiskStorage.getPresignedUrls({
      keys: ["cottages/1/фото x.jpg"],
    });
    expect(failures).toEqual([]);
    expect(urls[0].url).toBe(localFileUrl("cottages/1/фото x.jpg"));
    expect(urls[0].url).toContain("%D1%84");
    expect(decodeURIComponent(urls[0].url)).toContain("фото x.jpg");
  });

  it("deleteFile удаляет файл и идемпотентен", async () => {
    const res = await localDiskStorage.uploadFile({
      fileContent: "x",
      fileName: "cottages/1/a.jpg",
    });
    expect(await localDiskStorage.fileExists({ fileKey: res.key })).toBe(true);
    await localDiskStorage.deleteFile({ fileKey: res.key });
    expect(await localDiskStorage.fileExists({ fileKey: res.key })).toBe(false);
    // повторное удаление — не ошибка
    await expect(localDiskStorage.deleteFile({ fileKey: res.key })).resolves.toBe(true);
  });

  it("readFile отдаёт байты, для отсутствующего ключа — NOT_FOUND", async () => {
    const res = await localDiskStorage.uploadFile({
      fileContent: new Uint8Array([9, 8]),
      fileName: "cottages/1/b.jpg",
    });
    expect([...(await localDiskStorage.readFile({ fileKey: res.key }))]).toEqual([9, 8]);
    await expect(
      localDiskStorage.readFile({ fileKey: "cottages/1/missing.jpg" }),
    ).rejects.toMatchObject({ code: "STORAGE_OBJECT_NOT_FOUND" });
  });

  it("keyToAbsolutePath не выпускает за пределы хранилища", () => {
    expect(storageRoot()).toBe(path.resolve(tmpDir));
    expect(() => keyToAbsolutePath("../escape.jpg")).toThrow();
    expect(() => keyToAbsolutePath("a/../../escape.jpg")).toThrow();
    expect(() => keyToAbsolutePath("/abs.jpg")).toThrow();
    expect(() => keyToAbsolutePath("a\\b.jpg")).toThrow();
  });
});
