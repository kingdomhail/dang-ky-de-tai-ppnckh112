import { getCurrentUser } from "@/lib/auth";
import { ensureDatabaseFiles, readTopics, withDbLock } from "@/lib/db";
import { TopicsDashboard } from "@/components/TopicsDashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [user, topics] = await Promise.all([
    getCurrentUser(),
    withDbLock(async () => {
      await ensureDatabaseFiles();
      return readTopics();
    }),
  ]);

  return <TopicsDashboard initialUser={user} initialTopics={topics} />;
}
