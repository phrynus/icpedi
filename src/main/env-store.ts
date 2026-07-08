/**
 * .env 文件读写模块
 *
 * 职责：
 * 1. 读取 .env 文件解析为键值对
 * 2. 将配置对象写回 .env 文件
 */

import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'fs';
import { resolve } from 'path';
import { app } from 'electron';

/** .env 文件路径（开发环境用项目根，生产环境用 userData） */
export function getEnvPath(): string {
  if (app.isPackaged) {
    return resolve(app.getPath('userData'), '.env');
  }
  return resolve(app.getAppPath(), '.env');
}

/** 确保 .env 文件存在（首次启动从 .env.example 复制） */
export function ensureEnv(): void {
  const envPath = getEnvPath();
  if (!existsSync(envPath)) {
    const examplePath = app.isPackaged ? resolve(process.resourcesPath, '.env.example') : resolve(app.getAppPath(), '.env.example');
    if (existsSync(examplePath)) {
      copyFileSync(examplePath, envPath);
      console.log('[env-store] .env initialized from:', examplePath);
    }
  }
}

/** 数据库配置字段 */
export interface DbConfig {
  DB_HOST: string;
  DB_PORT: string;
  DB_USER: string;
  DB_PASSWORD: string;
  DB_NAME: string;
}

/**
 * 从 .env 文件读取当前数据库配置
 */
export function readDbConfig(): DbConfig {
  const envPath = getEnvPath();
  const defaults: DbConfig = {
    DB_HOST: '127.0.0.1',
    DB_PORT: '3306',
    DB_USER: 'root',
    DB_PASSWORD: '',
    DB_NAME: 'icpedi',
  };

  if (!existsSync(envPath)) {
    return defaults;
  }

  try {
    const content = readFileSync(envPath, 'utf-8');
    const result = { ...defaults };

    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      // 跳过空行和注释
      if (!trimmed || trimmed.startsWith('#')) continue;

      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;

      const key = trimmed.substring(0, eqIdx).trim();
      const value = trimmed.substring(eqIdx + 1).trim();

      if (key in result) {
        (result as Record<string, string>)[key] = value;
      }
    }

    return result;
  } catch {
    return defaults;
  }
}

/**
 * 将数据库配置写入 .env 文件
 * 保留已有注释和非 DB_ 开头的行
 */
export function writeDbConfig(config: Record<string, string>): void {
  const envPath = getEnvPath();

  // DB_ 开头的键集合
  const dbKeys = new Set(Object.keys(config));

  let newContent = '';
  const existing = existsSync(envPath) ? readFileSync(envPath, 'utf-8') : '# MySQL 数据库配置\n';

  // 处理已有内容：替换 DB_ 开头的行，保留其他行
  const lines = existing.split('\n');
  const written = new Set<string>();

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      newContent += line + '\n';
      continue;
    }
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) {
      newContent += line + '\n';
      continue;
    }
    const key = trimmed.substring(0, eqIdx).trim();
    if (dbKeys.has(key)) {
      newContent += `${key}=${config[key]}\n`;
      written.add(key);
    } else {
      newContent += line + '\n';
    }
  }

  // 追加尚未写入的键
  for (const key of dbKeys) {
    if (!written.has(key)) {
      newContent += `${key}=${config[key]}\n`;
      written.add(key);
    }
  }

  writeFileSync(envPath, newContent.trimEnd() + '\n', 'utf-8');
  console.log('[env-store] .env written successfully');
}
