import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value && process.env.NODE_ENV === "production") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value ?? "";
}

export const env = {
  appId: required("APP_ID"),
  appSecret: required("APP_SECRET"),
  isProduction: process.env.NODE_ENV === "production",
  databaseUrl: required("DATABASE_URL"),
  // Не обязательны для старта: без них молча отключаются Telegram и абсолютные URL.
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN ?? "",
  telegramChatId: process.env.TELEGRAM_CHAT_ID ?? "",
  siteUrl: (process.env.SITE_URL ?? "").replace(/\/+$/, ""),
  adminPropertyUrlTemplate:
    process.env.ADMIN_PROPERTY_URL_TEMPLATE ?? "",
};

import { SITE_URL } from "@contracts/site";

// Абсолютный URL сайта: из env, для локальной разработки — origin запроса,
// на проде — канонический SITE_URL (даже если за прокси пришёл http://).
export function resolveSiteUrl(req: Request): string {
  if (env.siteUrl) return env.siteUrl;
  const url = new URL(req.url);
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1") return url.origin;
  return SITE_URL;
}
