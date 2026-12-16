import { getCurrentUser } from "@/lib/auth";
import {
  ensureDatabaseFiles,
  readClasses,
  readTopics,
  withDbLock,
} from "@/lib/db";
import type { ClassroomSummary } from "@/types";
import { ClassesHome } from "@/components/ClassesHome";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [user, classes] = await Promise.all([
    getCurrentUser(),
    withDbLock(async () => {
      await ensureDatabaseFiles();
      const [allClasses, allTopics] = await Promise.all([
        readClasses(),
        readTopics(),
      ]);

      const statsByClass = new Map<
        string,
        { topicCount: number; memberCount: number }
      >();
      for (const t of allTopics) {
        const cur = statsByClass.get(t.classId) ?? {
          topicCount: 0,
          memberCount: 0,
        };
        cur.topicCount += 1;
        cur.memberCount += t.members.length;
        statsByClass.set(t.classId, cur);
      }

      return allClasses.map<ClassroomSummary>((c) => {
        const s = statsByClass.get(c.id) ?? { topicCount: 0, memberCount: 0 };
        return {
          ...c,
          topicCount: s.topicCount,
          memberCount: s.memberCount,
        };
      });
    }),
  ]);

  return <ClassesHome initialUser={user} initialClasses={classes} />;
}
