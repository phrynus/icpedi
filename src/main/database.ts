/**
 * MySQL 数据库模块
 *
 * 职责：
 * 1. 创建 MySQL 连接池
 * 2. 提供文章搜索功能（按 typename / title / content 权重排序）
 */

import mysql from 'mysql2/promise';
import { config } from 'dotenv';
import { existsSync } from 'fs';
import { getEnvPath, ensureEnv } from './env-store';

// 确保 .env 存在（首次启动自动初始化），然后加载
ensureEnv();
const envPath = getEnvPath();
if (existsSync(envPath)) {
  config({ path: envPath });
  console.log('[database] .env loaded from:', envPath);
} else {
  console.log('[database] No .env found at:', envPath);
}

// 调试：打印加载到的配置（隐藏密码）
console.log('[database] DB config:', {
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  database: process.env.DB_NAME,
});

/** 连接池 */
let pool: mysql.Pool | null = null;

/** 数据库配置 */
const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'icpedi',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
};

/**
 * 获取连接池（懒初始化）
 */
function getPool(): mysql.Pool {
  if (!pool) {
    pool = mysql.createPool(dbConfig);
  }
  return pool;
}

/**
 * 文章搜索结果类型
 */
export interface Article {
  id: number;
  db: string;
  website: string;
  typename: string;
  title: string;
  litpic: string;
  content: string;
  imgs: unknown;
  created_at: string;
  score: number;
}

/**
 * 测试数据库连接（返回详细结果）
 */
export async function testConnection(): Promise<{ ok: boolean; error?: string }> {
  try {
    const p = getPool();
    await p.execute('SELECT 1');
    console.log('[database] Connection test OK');
    return { ok: true };
  } catch (err: unknown) {
    const msg = String(err);
    console.error('[database] Connection test FAILED:', msg);
    return { ok: false, error: msg };
  }
}

/**
 * 关闭连接池（应用退出时调用）
 */
export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

/**
 * 重新加载 .env 配置并重置连接池
 * 在用户修改 .env 后调用
 */
export async function reloadConfig(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
  // 重新加载 .env
  const envPath = getEnvPath();
  if (existsSync(envPath)) {
    config({ path: envPath, override: true });
    console.log('[database] Config reloaded from:', envPath);
  }
  // 同步更新 dbConfig（否则下次 getPool() 仍使用旧配置）
  dbConfig.host = process.env.DB_HOST || '127.0.0.1';
  dbConfig.port = Number(process.env.DB_PORT) || 3306;
  dbConfig.user = process.env.DB_USER || 'root';
  dbConfig.password = process.env.DB_PASSWORD || '';
  dbConfig.database = process.env.DB_NAME || 'icpedi';
  console.log('[database] Pool reset, new config:', {
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    database: dbConfig.database,
  });
}

/**
 * 搜索结果
 */
export interface SearchResult {
  total: number;
  list: Article[];
}

/**
 * 搜索文章
 *
 * 权重规则：
 * - typename 匹配：100 分
 * - title 匹配：50 分
 * - content 匹配：10 分
 *
 * @param keyword 搜索关键词
 * @param limit   每页条数（默认 50）
 * @param offset  偏移量（默认 0）
 * @param shuffle 是否随机打乱结果（打乱时忽略分页，返回全部结果）
 */
export async function searchArticles(keyword: string, limit = 50, offset = 0, shuffle = false): Promise<SearchResult> {
  const p = getPool();
  const like = `%${keyword}%`;
  console.log('[database] Searching for:', keyword, 'limit:', limit, 'offset:', offset, 'shuffle:', shuffle);

  // 查询总数
  const [countRows] = await p.execute<mysql.RowDataPacket[]>(
    `SELECT COUNT(*) AS total
     FROM articles
     WHERE typename LIKE ?
        OR title    LIKE ?
        OR content  LIKE ?`,
    [like, like, like],
  );
  const total = Number(countRows[0]?.total) ?? 0;
  console.log('[database] Total matches:', total);

  if (shuffle) {
    // 随机打乱：ORDER BY RAND()，返回 limit 条
    const [rows] = await p.query<mysql.RowDataPacket[]>(
      `SELECT *,
              ( CASE WHEN typename LIKE ? THEN 100 ELSE 0 END +
                CASE WHEN title    LIKE ? THEN 50  ELSE 0 END +
                CASE WHEN content  LIKE ? THEN 10  ELSE 0 END ) AS score
       FROM articles
       WHERE typename LIKE ?
          OR title    LIKE ?
          OR content  LIKE ?
       ORDER BY RAND()
       LIMIT ?`,
      [like, like, like, like, like, like, limit],
    );
    console.log('[database] Shuffled rows returned:', rows.length);
    return { total, list: rows as Article[] };
  }

  // 查询列表（带权重排序） — 用 query() 避免预编译协议对 CASE WHEN 中 ? 占位符的兼容问题
  const [rows] = await p.query<mysql.RowDataPacket[]>(
    `SELECT *,
            ( CASE WHEN typename LIKE ? THEN 100 ELSE 0 END +
              CASE WHEN title    LIKE ? THEN 50  ELSE 0 END +
              CASE WHEN content  LIKE ? THEN 10  ELSE 0 END ) AS score
     FROM articles
     WHERE typename LIKE ?
        OR title    LIKE ?
        OR content  LIKE ?
     ORDER BY score DESC
     LIMIT ? OFFSET ?`,
    [like, like, like, like, like, like, limit, offset],
  );

  console.log('[database] Rows returned:', rows.length);

  return {
    total,
    list: rows as Article[],
  };
}
