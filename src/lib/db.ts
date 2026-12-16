import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import {
  DEFAULT_MAX_MEMBERS_PER_TOPIC,
  DEFAULT_MAX_TOPICS,
  type Classroom,
  type Topic,
  type UserRecord,
} from "@/types";

const DATA_DIR = path.join(process.cwd(), "data");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const TOPICS_FILE = path.join(DATA_DIR, "topics.json");
const CLASSES_FILE = path.join(DATA_DIR, "classes.json");

const LEGACY_CLASS_ID = "default-class";
const LEGACY_CLASS_CODE = "MACDINH";

/**
 * Global promise-chain mutex stored on globalThis so Next.js HMR / module reloads
 * always share the exact same serialization queue for file I/O.
 */
const globalForDb = globalThis as typeof globalThis & {
  __dbMutexQueue?: Promise<unknown>;
  __dbMigrated?: boolean;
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

interface LegacyUserRecord {
  mssv: string;
  name: string;
  password: string;
  createdTopicId?: string | null;
  joinedTopicId?: string | null;
  createdTopicsByClass?: Record<string, string>;
  joinedTopicsByClass?: Record<string, string>;
}

interface LegacyTopicRecord extends Omit<Topic, "classId"> {
  classId?: string;
}

/**
 * Automatically upgrades any legacy users.json / topics.json data (from before
 * classrooms were added) into the new per-class schema without losing records.
 */
async function migrateLegacyDataIfNeeded(): Promise<void> {
  await ensureFile(USERS_FILE, "[]\n");
  await ensureFile(TOPICS_FILE, "[]\n");
  await ensureFile(CLASSES_FILE, "[]\n");

  const [rawUsers, rawTopics, rawClasses] = await Promise.all([
    readJsonArray<LegacyUserRecord>(USERS_FILE),
    readJsonArray<LegacyTopicRecord>(TOPICS_FILE),
    readJsonArray<Classroom>(CLASSES_FILE),
  ]);

  let usersDirty = false;
  let topicsDirty = false;
  let classesDirty = false;

  const classes = [...rawClasses];

  // If there are legacy topics without a classId, attach them to a default classroom
  const hasOrphanTopics = rawTopics.some((t) => !t.classId);
  if (hasOrphanTopics && !classes.some((c) => c.id === LEGACY_CLASS_ID)) {
    const firstTopic = rawTopics.find((t) => !t.classId);
    classes.push({
      id: LEGACY_CLASS_ID,
      code: LEGACY_CLASS_CODE,
      name: "Lớp mặc định",
      description: "Lớp học tự động khởi tạo từ dữ liệu đề tài trước đó.",
      creatorMssv: firstTopic?.creatorMssv ?? "SYSTEM",
      creatorName: firstTopic?.creatorName ?? "Hệ thống",
      maxTopics: DEFAULT_MAX_TOPICS,
      maxMembersPerTopic: DEFAULT_MAX_MEMBERS_PER_TOPIC,
      createdAt: firstTopic?.createdAt ?? new Date().toISOString(),
    });
    classesDirty = true;
  }

  const topics: Topic[] = rawTopics.map((t) => {
    if (!t.classId) {
      topicsDirty = true;
      return { ...t, classId: LEGACY_CLASS_ID };
    }
    return t as Topic;
  });

  const topicClassMap = new Map<string, string>(
    topics.map((t) => [t.id, t.classId])
  );

  const users: UserRecord[] = rawUsers.map((u) => {
    if (
      u.createdTopicsByClass &&
      typeof u.createdTopicsByClass === "object" &&
      u.joinedTopicsByClass &&
      typeof u.joinedTopicsByClass === "object" &&
      !("createdTopicId" in u) &&
      !("joinedTopicId" in u)
    ) {
      return {
        mssv: u.mssv,
        name: u.name,
        password: u.password,
        createdTopicsByClass: u.createdTopicsByClass,
        joinedTopicsByClass: u.joinedTopicsByClass,
      };
    }

    usersDirty = true;
    const createdTopicsByClass: Record<string, string> = {
      ...(u.createdTopicsByClass ?? {}),
    };
    const joinedTopicsByClass: Record<string, string> = {
      ...(u.joinedTopicsByClass ?? {}),
    };

    if (u.createdTopicId) {
      const cId = topicClassMap.get(u.createdTopicId) ?? LEGACY_CLASS_ID;
      createdTopicsByClass[cId] = u.createdTopicId;
    }
    if (u.joinedTopicId) {
      const cId = topicClassMap.get(u.joinedTopicId) ?? LEGACY_CLASS_ID;
      joinedTopicsByClass[cId] = u.joinedTopicId;
    }

    return {
      mssv: u.mssv,
      name: u.name,
      password: u.password,
      createdTopicsByClass,
      joinedTopicsByClass,
    };
  });

  if (classesDirty) await writeJsonArray(CLASSES_FILE, classes);
  if (topicsDirty) await writeJsonArray(TOPICS_FILE, topics);
  if (usersDirty) await writeJsonArray(USERS_FILE, users);
}

export async function ensureDatabaseFiles(): Promise<void> {
  if (!globalForDb.__dbMigrated) {
    await migrateLegacyDataIfNeeded();
    globalForDb.__dbMigrated = true;
    return;
  }
  await ensureFile(USERS_FILE, "[]\n");
  await ensureFile(TOPICS_FILE, "[]\n");
  await ensureFile(CLASSES_FILE, "[]\n");
}

export async function readClasses(): Promise<Classroom[]> {
  await ensureDatabaseFiles();
  return readJsonArray<Classroom>(CLASSES_FILE);
}

export async function writeClasses(classes: Classroom[]): Promise<void> {
  await writeJsonArray(CLASSES_FILE, classes);
}

export async function readUsers(): Promise<UserRecord[]> {
  await ensureDatabaseFiles();
  return readJsonArray<UserRecord>(USERS_FILE);
}

export async function writeUsers(users: UserRecord[]): Promise<void> {
  await writeJsonArray(USERS_FILE, users);
}

export async function readTopics(): Promise<Topic[]> {
  await ensureDatabaseFiles();
  return readJsonArray<Topic>(TOPICS_FILE);
}

export async function writeTopics(topics: Topic[]): Promise<void> {
  await writeJsonArray(TOPICS_FILE, topics);
}
