export const MAX_TOPICS = 16;
export const MAX_MEMBERS_PER_TOPIC = 12;

export interface UserRecord {
  mssv: string;
  name: string;
  password: string;
  createdTopicId: string | null;
  joinedTopicId: string | null;
}

export interface PublicUser {
  mssv: string;
  name: string;
  createdTopicId: string | null;
  joinedTopicId: string | null;
}

export interface TopicMember {
  mssv: string;
  name: string;
}

export interface Topic {
  id: string;
  title: string;
  description: string;
  creatorMssv: string;
  creatorName: string;
  members: TopicMember[];
  createdAt: string;
  updatedAt?: string;
}

export interface TopicsApiResponse {
  topics: Topic[];
  meta: {
    totalTopics: number;
    maxTopics: number;
    maxMembersPerTopic: number;
  };
}
