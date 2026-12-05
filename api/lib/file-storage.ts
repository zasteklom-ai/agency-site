import { storage as platformStorage, type Storage } from "./storage";
import { localDiskStorage } from "./local-storage";

// Единая точка доступа к хранилищу фото. Платформенный AgentGW OSS
// (lib/storage.ts) работает только там, где платформа выдала KIMI_*
// переменные; на self-hosted VPS их нет и не будет — тогда файлы
// складываются на диск (lib/local-storage.ts) и раздаются роутом
// /api/files/*. Выбор — лениво при первом обращении: .env к этому
// моменту уже загружен (api/lib/env.ts), а у standalone-скриптов
// сработает loadEnvFile-фолбэк.
//
// Ключи у обоих бэкендов в одном формате, cottage_photos.url =
// «storage://<key>» остаётся валидным при переключении.

type FileStorage = Pick<
  Storage,
  "uploadFile" | "getPresignedUrl" | "getPresignedUrls" | "deleteFile" | "fileExists" | "readFile"
>;

let envChecked = false;

function platformProvisioned(): boolean {
  const proc = process as NodeJS.Process & { loadEnvFile?: (path?: string) => void };
  if (!proc.env.KIMI_AGENTGW_BASE_URL && typeof proc.loadEnvFile === "function") {
    if (!envChecked) {
      envChecked = true;
      try {
        proc.loadEnvFile();
      } catch {
        // нет .env — значит платформенное хранилище не выдано
      }
    }
  }
  return Boolean(
    proc.env.KIMI_AGENTGW_BASE_URL &&
      proc.env.KIMI_AGENTGW_API_KEY &&
      proc.env.KIMI_STORAGE_RESOURCE_ID,
  );
}

let resolved: { backend: FileStorage; local: boolean } | undefined;

function backend(): { backend: FileStorage; local: boolean } {
  if (!resolved) {
    const local = !platformProvisioned();
    resolved = { backend: local ? (localDiskStorage as FileStorage) : platformStorage, local };
  }
  return resolved;
}

export function usingLocalStorage(): boolean {
  return backend().local;
}

export const fileStorage: FileStorage = {
  uploadFile: (input) => backend().backend.uploadFile(input),
  getPresignedUrl: (input) => backend().backend.getPresignedUrl(input),
  getPresignedUrls: (input) => backend().backend.getPresignedUrls(input),
  deleteFile: (input) => backend().backend.deleteFile(input),
  fileExists: (input) => backend().backend.fileExists(input),
  readFile: (input) => backend().backend.readFile(input),
};
