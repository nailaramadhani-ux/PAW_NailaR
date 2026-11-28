import type {
  Task,
  TaskCounts,
  TaskFileAttachment,
  TaskFilter,
  TaskInput,
  TaskStatus,
} from '../types/task';

export const MAX_FILE_SIZE_BYTES = 1_572_864;

export const ALLOWED_FILE_EXTENSIONS: readonly string[] = [
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.zip',
  '.png',
  '.jpg',
  '.jpeg',
  '.txt',
];

export function filterItems<T>(
  items: readonly T[],
  predicate: (item: T) => boolean,
): T[] {
  return items.filter(predicate);
}

export function countItems<T>(
  items: readonly T[],
  predicate: (item: T) => boolean,
): number {
  let count = 0;
  for (const item of items) {
    if (predicate(item)) {
      count += 1;
    }
  }
  return count;
}

export function formatMeetingLabel(meeting: string): string {
  const trimmed = meeting.trim();
  if (!trimmed) {
    return 'Tugas Kuliah';
  }
  if (/^\d+$/.test(trimmed)) {
    return `Pertemuan ${trimmed}`;
  }
  return trimmed;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isAllowedFileExtension(fileName: string): boolean {
  const lower = fileName.trim().toLowerCase();
  return ALLOWED_FILE_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function readFileAsAttachment(
  file: File,
): Promise<TaskFileAttachment> {
  return new Promise((resolve, reject) => {
    if (!isAllowedFileExtension(file.name)) {
      reject(
        new Error(
          `Format file tidak didukung. Gunakan: ${ALLOWED_FILE_EXTENSIONS.join(', ')}`,
        ),
      );
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      reject(
        new Error(
          `Ukuran file "${file.name}" (${formatFileSize(file.size)}) melebihi batas 1.5 MB untuk localStorage.`,
        ),
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Gagal membaca isi file.'));
        return;
      }
      resolve({
        name: file.name,
        size: file.size,
        mimeType: file.type || 'application/octet-stream',
        dataUrl: result,
      });
    };
    reader.onerror = () => {
      reject(new Error('Terjadi kesalahan saat membaca file.'));
    };
    reader.readAsDataURL(file);
  });
}

export function triggerFileDownload(file: TaskFileAttachment): void {
  const parts = file.dataUrl.split(',');
  if (parts.length < 2) {
    return;
  }

  const meta = parts[0];
  const base64Data = parts[1];
  const mimeMatch = /^data:([^;]+);/i.exec(meta);
  const mimeType = mimeMatch?.[1] || file.mimeType || 'application/octet-stream';

  const binaryString = window.atob(base64Data);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i += 1) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  const blob = new Blob([bytes], { type: mimeType });
  const blobUrl = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
}

export function createTask(input: TaskInput): Task {
  const now: number = Date.now();
  const suffix: string = Math.random().toString(36).slice(2, 7);
  const isFile = input.attachmentType === 'file' && input.attachmentFile !== null;

  return {
    id: `t-${now}-${suffix}`,
    meeting: input.meeting.trim(),
    title: input.title.trim(),
    description: input.description.trim(),
    attachmentType: isFile ? 'file' : 'link',
    attachmentUrl: isFile ? '' : sanitizeUrl(input.attachmentUrl),
    attachmentFile: isFile ? input.attachmentFile : null,
    status: input.status,
    createdAt: now,
    updatedAt: now,
  };
}

export function computeTaskCounts(tasks: readonly Task[]): TaskCounts {
  const all: number = tasks.length;
  const completed: number = countItems<Task>(
    tasks,
    (task) => task.status === 'completed',
  );
  const pending: number = all - completed;
  const allCompleted: boolean = all > 0 && pending === 0;

  return {
    all,
    completed,
    pending,
    allCompleted,
  };
}

export function getFilteredTasks(
  tasks: readonly Task[],
  filter: TaskFilter,
): Task[] {
  const filtered: Task[] =
    filter === 'all'
      ? [...tasks]
      : filterItems<Task>(tasks, (task) => task.status === filter);

  return filtered.sort((a, b) => {
    if (a.status !== b.status) {
      return a.status === 'pending' ? -1 : 1;
    }
    return b.createdAt - a.createdAt;
  });
}

export function getStatusText(status: TaskStatus): string {
  return status === 'completed' ? 'Selesai' : 'Belum Selesai';
}

export function sanitizeUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return '';
  }

  const normalized =
    /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(normalized);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
