import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import type { Topic, UserRecord } from "@/types";

const DATA_DIR = path.join(process.cwd(), "data");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const TOPICS_FILE = path.join(DATA_DIR, "topics.json");

/**
 * Global promise-chain mutex stored on globalThis so Next.js HMR / module reloads
 * always share the exact same serialization queue for file I/O.
 */
const globalForDb = globalThis as typeof globalThis & {
  __dbMutexQueue?: Promise<unknown>;
};

export function withDbLock<T>(task: () => Promise<T>): Promise<T> {
  const previous = globalForDb.__dbMutexQueue ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(task);
  globalForDb.__dbMutexQueue = next;
  return next;
}

async function ensureFile(filePath: string, defaultContent: string): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(filePath);
  } catch {
    await atomicWriteText(filePath, defaultContent);
  }
}

async function atomicWriteText(filePath: string, content: string): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${process.pid}.${crypto.randomBytes(6).toString("hex")}.tmp`;
  await fs.writeFile(tempPath, content, "utf8");

  // On Windows, fs.rename can occasionally hit EPERM/EBUSY when an antivirus or indexer
  // briefly inspects the file. Retry a few times before falling back.
  let lastError: unknown;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await fs.rename(tempPath, filePath);
      return;
    } catch (err) {
      lastError = err;
      await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1)));
    }
  }

  // Fallback: copy directly and clean up temp file
  try {
    await fs.writeFile(filePath, content, "utf8");
    await fs.unlink(tempPath).catch(() => undefined);
  } catch {
    await fs.unlink(tempPath).catch(() => undefined);
    throw lastError;
  }
}

async function readJsonArray<T>(filePath: string): Promise<T[]> {
  await ensureFile(filePath, "[]\n");
  const raw = await fs.readFile(filePath, "utf8");
  const trimmed = raw.trim();
  if (!trimmed) {
    return [];
  }
  const parsed = JSON.parse(trimmed);
  if (!Array.isArray(parsed)) {
    throw new Error(`Invalid JSON array format in ${path.basename(filePath)}`);
  }
  return parsed as T[];
}

async function writeJsonArray<T>(filePath: string, data: T[]): Promise<void> {
  const serialized = `${JSON.stringify(data, null, 2)}\n`;
  await atomicWriteText(filePath, serialized);
}

export async function ensureDatabaseFiles(): Promise<void> {
  await ensureFile(USERS_FILE, "[]\n");
  await ensureFile(TOPICS_FILE, "[]\n");
}

export async function readUsers(): Promise<UserRecord[]> {
  return readJsonArray<UserRecord>(USERS_FILE);
}

export async function writeUsers(users: UserRecord[]): Promise<void> {
  await writeJsonArray(USERS_FILE, users);
}

export async function readTopics(): Promise<Topic[]> {
  return readJsonArray<Topic>(TOPICS_FILE);
}

export async function writeTopics(topics: Topic[]): Promise<void> {
  await writeJsonArray(TOPICS_FILE, topics);
}
