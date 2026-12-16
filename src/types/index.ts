export const DEFAULT_MAX_TOPICS = 16;
export const DEFAULT_MAX_MEMBERS_PER_TOPIC = 12;

export interface Classroom {
  id: string;
  code: string;
  name: string;
  description: string;
  creatorMssv: string;
  creatorName: string;
  maxTopics: number;
  maxMembersPerTopic: number;
  createdAt: string;
  updatedAt?: string;
}

export interface ClassroomSummary extends Classroom {
  topicCount: number;
  memberCount: number;
}

export interface UserRecord {
  mssv: string;
  name: string;
  password: string;
  /** Map classId -> topicId that the student created in that class */
  createdTopicsByClass: Record<string, string>;
  /** Map classId -> topicId that the student joined in that class */
  joinedTopicsByClass: Record<string, string>;
}

export interface PublicUser {
  mssv: string;
  name: string;
  createdTopicsByClass: Record<string, string>;
  joinedTopicsByClass: Record<string, string>;
}

export interface TopicMember {
  mssv: string;
  name: string;
}

export interface Topic {
  id: string;
  classId: string;
  title: string;
  description: string;
  creatorMssv: string;
  creatorName: string;
  members: TopicMember[];
  createdAt: string;
  updatedAt?: string;
}

export interface TopicsApiResponse {
  classroom: Classroom;
  topics: Topic[];
  meta: {
    totalTopics: number;
    maxTopics: number;
    maxMembersPerTopic: number;
  };
}
