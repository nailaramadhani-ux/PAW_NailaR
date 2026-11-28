export type TaskStatus = 'pending' | 'completed';

export type TaskFilter = 'all' | TaskStatus;

export type AttachmentType = 'link' | 'file';

export interface TaskFileAttachment {
  name: string;
  size: number;
  mimeType: string;
  dataUrl: string;
}

export interface Task {
  id: string;
  meeting: string;
  title: string;
  description: string;
  attachmentType: AttachmentType;
  attachmentUrl: string;
  attachmentFile: TaskFileAttachment | null;
  status: TaskStatus;
  createdAt: number;
  updatedAt: number;
}

export interface TaskInput {
  meeting: string;
  title: string;
  description: string;
  attachmentType: AttachmentType;
  attachmentUrl: string;
  attachmentFile: TaskFileAttachment | null;
  status: TaskStatus;
}

export interface TaskCounts {
  all: number;
  completed: number;
  pending: number;
  allCompleted: boolean;
}

export interface AppConfig {
  appName: string;
  studentName: string;
  studentInfo: string;
  isProduction: boolean;
}
