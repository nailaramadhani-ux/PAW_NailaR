import './styles/main.css';

import type {
  AppConfig,
  AttachmentType,
  Task,
  TaskCounts,
  TaskFilter,
  TaskInput,
  TaskStatus,
} from './types/task';
import { getAppConfig } from './utils/env';
import { loadFromStorage, saveToStorage } from './utils/storage';
import {
  ALLOWED_FILE_EXTENSIONS,
  computeTaskCounts,
  createTask,
  escapeHtml,
  formatFileSize,
  formatMeetingLabel,
  getFilteredTasks,
  getStatusText,
  readFileAsAttachment,
  sanitizeUrl,
  triggerFileDownload,
} from './utils/taskHelpers';

const TASKS_STORAGE_KEY = 'tugasnaila_tasks_v2';

interface AppState {
  tasks: Task[];
  activeFilter: TaskFilter;
  isTaskModalOpen: boolean;
  editingTaskId: string | null;
  formDraft: TaskInput | null;
  formError: string;
  confirmDeleteId: string | null;
}

const config: AppConfig = getAppConfig();
document.title = `${config.appName} — ${config.studentName}`;

function normalizeTasks(rawTasks: readonly Task[]): Task[] {
  return rawTasks.map((task) => {
    const hasFile = task.attachmentFile !== null && task.attachmentFile !== undefined;
    return {
      ...task,
      attachmentType: task.attachmentType ?? (hasFile ? 'file' : 'link'),
      attachmentUrl: task.attachmentUrl ?? '',
      attachmentFile: task.attachmentFile ?? null,
    };
  });
}

const state: AppState = {
  tasks: normalizeTasks(
    loadFromStorage<Task[]>(TASKS_STORAGE_KEY, [], window.localStorage),
  ),
  activeFilter: 'all',
  isTaskModalOpen: false,
  editingTaskId: null,
  formDraft: null,
  formError: '',
  confirmDeleteId: null,
};

function persistTasks(): boolean {
  return saveToStorage<Task[]>(
    TASKS_STORAGE_KEY,
    state.tasks,
    window.localStorage,
  );
}

function createEmptyDraft(): TaskInput {
  return {
    meeting: '',
    title: '',
    description: '',
    attachmentType: 'link',
    attachmentUrl: '',
    attachmentFile: null,
    status: 'pending',
  };
}

function syncDraftFromDom(): void {
  const form = document.querySelector<HTMLFormElement>('#task-form');
  if (!form || !state.formDraft) {
    return;
  }

  const formData = new FormData(form);
  state.formDraft = {
    ...state.formDraft,
    meeting: String(formData.get('meeting') ?? ''),
    title: String(formData.get('title') ?? ''),
    description: String(formData.get('description') ?? ''),
    status: (formData.get('status') as TaskStatus) || 'pending',
    attachmentUrl:
      state.formDraft.attachmentType === 'link'
        ? String(formData.get('attachmentUrl') ?? '')
        : state.formDraft.attachmentUrl,
  };
}

function renderProfileCard(counts: TaskCounts): string {
  const initial = config.studentName.trim().charAt(0).toUpperCase() || 'N';

  return `
    <section class="profile-card" aria-label="Profil Mahasiswa">
      <div class="profile-identity">
        <div class="profile-avatar" aria-hidden="true">${escapeHtml(initial)}</div>
        <div>
          <h2 class="profile-name">${escapeHtml(config.studentName)}</h2>
          <p class="profile-sub">${escapeHtml(config.studentInfo)}</p>
        </div>
      </div>

      <div class="profile-stats">
        <div class="stat-item">
          <span class="stat-num">${counts.all}</span>
          <span class="stat-label">Total</span>
        </div>
        <div class="stat-item">
          <span class="stat-num">${counts.pending}</span>
          <span class="stat-label">Belum</span>
        </div>
        <div class="stat-item">
          <span class="stat-num">${counts.completed}</span>
          <span class="stat-label">Selesai</span>
        </div>
      </div>
    </section>
  `;
}

function renderTaskAttachment(task: Task): string {
  if (task.attachmentType === 'file' && task.attachmentFile) {
    return `
      <div class="task-attachment-box">
        <span class="task-attachment-info">
          ${escapeHtml(task.attachmentFile.name)} (${escapeHtml(formatFileSize(task.attachmentFile.size))})
        </span>
        <button
          type="button"
          class="btn btn-sm btn-primary"
          data-action="download-file"
          data-id="${escapeHtml(task.id)}"
        >
          Unduh File
        </button>
      </div>
    `;
  }

  if (task.attachmentType === 'link' && task.attachmentUrl) {
    return `
      <div class="task-attachment-box">
        <span class="task-attachment-info">Link Lampiran Tugas</span>
        <a
          class="btn btn-sm btn-primary"
          href="${escapeHtml(task.attachmentUrl)}"
          target="_blank"
          rel="noopener noreferrer"
        >
          Buka Link ↗
        </a>
      </div>
    `;
  }

  return '';
}

function renderTaskCard(task: Task): string {
  const isCompleted = task.status === 'completed';
  const isConfirmingDelete = state.confirmDeleteId === task.id;

  return `
    <article class="task-card ${isCompleted ? 'is-completed' : ''}">
      <div>
        <div class="task-card-top">
          <span class="meeting-tag">${escapeHtml(formatMeetingLabel(task.meeting))}</span>
          <span class="status-pill ${isCompleted ? 'is-completed' : ''}">
            ${getStatusText(task.status)}
          </span>
        </div>

        <h3 class="task-title">${escapeHtml(task.title)}</h3>
        ${task.description ? `<p class="task-desc">${escapeHtml(task.description)}</p>` : ''}

        ${renderTaskAttachment(task)}
      </div>

      <div class="task-actions">
        <button
          type="button"
          class="btn btn-sm btn-primary"
          data-action="toggle-status"
          data-id="${escapeHtml(task.id)}"
        >
          ${isCompleted ? 'Tandai Belum' : 'Tandai Selesai'}
        </button>

        <div class="task-actions-right">
          <button
            type="button"
            class="btn btn-sm btn-ghost"
            data-action="edit"
            data-id="${escapeHtml(task.id)}"
          >
            Edit
          </button>

          ${isConfirmingDelete
      ? `
                <button
                  type="button"
                  class="btn btn-sm btn-danger"
                  data-action="confirm-delete"
                  data-id="${escapeHtml(task.id)}"
                >
                  Hapus
                </button>
                <button
                  type="button"
                  class="btn btn-sm btn-ghost"
                  data-action="cancel-delete"
                  data-id="${escapeHtml(task.id)}"
                >
                  Batal
                </button>
              `
      : `
                <button
                  type="button"
                  class="btn btn-sm btn-danger-ghost"
                  data-action="request-delete"
                  data-id="${escapeHtml(task.id)}"
                >
                  Hapus
                </button>
              `
    }
        </div>
      </div>
    </article>
  `;
}

function renderEmptyState(counts: TaskCounts): string {
  if (counts.all === 0) {
    return `
      <div class="empty-state">
        <p class="empty-title">Belum ada tugas kuliah</p>
        <p class="empty-desc">
          Klik tombol di bawah untuk menambahkan daftar tugas kuliah pertama.
        </p>
        <button type="button" class="btn btn-primary" data-action="open-add">
          + Tambah Tugas
        </button>
      </div>
    `;
  }

  const label = state.activeFilter === 'completed' ? 'selesai' : 'belum selesai';
  return `
    <div class="empty-state">
      <p class="empty-title">Tidak ada tugas berstatus ${label}</p>
      <p class="empty-desc">Pilih filter "Semua" untuk melihat seluruh tugas yang tersedia.</p>
    </div>
  `;
}

function renderAttachmentField(draft: TaskInput): string {
  const acceptList = ALLOWED_FILE_EXTENSIONS.join(',');

  return `
    <div class="field">
      <span class="field-label">Metode Pengumpulan (Opsional)</span>
      <div class="mode-switch" role="group" aria-label="Pilih metode pengumpulan">
        <button
          type="button"
          class="mode-switch-btn ${draft.attachmentType === 'link' ? 'is-active' : ''}"
          data-attachment-mode="link"
        >
          Link Tugas
        </button>
        <button
          type="button"
          class="mode-switch-btn ${draft.attachmentType === 'file' ? 'is-active' : ''}"
          data-attachment-mode="file"
        >
          Upload File
        </button>
      </div>

      ${draft.attachmentType === 'link'
      ? `
            <input
              id="input-url"
              name="attachmentUrl"
              type="url"
              placeholder="https://..."
              value="${escapeHtml(draft.attachmentUrl)}"
              aria-label="Link Tugas"
            />
          `
      : `
            <input
              id="input-file"
              type="file"
              class="file-input-hidden"
              accept="${escapeHtml(acceptList)}"
            />
            ${draft.attachmentFile
        ? `
                  <div class="file-selected-card">
                    <div class="file-selected-meta">
                      <span class="file-selected-name">${escapeHtml(draft.attachmentFile.name)}</span>
                      <span class="file-selected-size">Ukuran: ${escapeHtml(formatFileSize(draft.attachmentFile.size))}</span>
                    </div>
                    <div class="file-selected-actions">
                      <button type="button" class="btn btn-sm btn-primary" id="pick-file-btn">
                        Ganti File
                      </button>
                      <button type="button" class="btn btn-sm btn-danger-ghost" id="remove-file-btn">
                        Hapus
                      </button>
                    </div>
                  </div>
                `
        : `
                  <div class="file-drop-box">
                    <button type="button" class="btn btn-sm btn-primary" id="pick-file-btn">
                      Pilih File Dokumen
                    </button>
                    <p class="file-hint">
                      Format: PDF, DOC/DOCX, PPT/PPTX, ZIP, PNG/JPG, TXT. Maksimal 1.5 MB agar aman tersimpan di localStorage.
                    </p>
                  </div>
                `
      }
          `
    }
    </div>
  `;
}

function renderTaskModal(): string {
  if (!state.isTaskModalOpen || !state.formDraft) {
    return '';
  }

  const draft = state.formDraft;
  const isEditing = state.editingTaskId !== null;

  return `
    <div class="modal-backdrop" id="task-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
      <div class="modal-dialog">
        <div class="modal-header">
          <h2 id="task-modal-title">${isEditing ? 'Edit Tugas' : 'Tambah Tugas'}</h2>
          <button type="button" class="modal-close" id="task-modal-close" aria-label="Tutup modal">&times;</button>
        </div>

        <form id="task-form" class="modal-form">
          <div class="field-row">
            <div class="field">
              <label for="input-meeting">Pertemuan ke-</label>
              <input
                id="input-meeting"
                name="meeting"
                type="text"
                required
                maxlength="40"
                placeholder="Contoh: Pertemuan 1"
                value="${escapeHtml(draft.meeting)}"
              />
            </div>

            <div class="field">
              <label for="input-status">Status</label>
              <select id="input-status" name="status">
                <option value="pending" ${draft.status === 'pending' ? 'selected' : ''}>Belum Selesai</option>
                <option value="completed" ${draft.status === 'completed' ? 'selected' : ''}>Selesai</option>
              </select>
            </div>
          </div>

          <div class="field">
            <label for="input-title">Judul Tugas</label>
            <input
              id="input-title"
              name="title"
              type="text"
              required
              maxlength="120"
              placeholder="Contoh: Membuat Website Daftar Tugas"
              value="${escapeHtml(draft.title)}"
            />
          </div>

          <div class="field">
            <label for="input-description">Deskripsi Singkat</label>
            <textarea
              id="input-description"
              name="description"
              maxlength="300"
              placeholder="Catatan singkat mengenai tugas (opsional)"
            >${escapeHtml(draft.description)}</textarea>
          </div>

          ${renderAttachmentField(draft)}

          ${state.formError
      ? `<p class="form-error" role="alert">${escapeHtml(state.formError)}</p>`
      : ''
    }

          <div class="modal-actions">
            <button type="button" class="btn btn-secondary" id="task-modal-cancel">Batal</button>
            <button type="submit" class="btn btn-primary">
              ${isEditing ? 'Simpan Perubahan' : 'Simpan Tugas'}
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function openTaskModal(editingTaskId: string | null): void {
  const existingTask = editingTaskId
    ? state.tasks.find((task) => task.id === editingTaskId) ?? null
    : null;

  state.editingTaskId = existingTask ? existingTask.id : null;
  state.formDraft = existingTask
    ? {
      meeting: existingTask.meeting,
      title: existingTask.title,
      description: existingTask.description,
      attachmentType: existingTask.attachmentType,
      attachmentUrl: existingTask.attachmentUrl,
      attachmentFile: existingTask.attachmentFile,
      status: existingTask.status,
    }
    : createEmptyDraft();
  state.formError = '';
  state.isTaskModalOpen = true;
  state.confirmDeleteId = null;

  renderApp();
  document.querySelector<HTMLInputElement>('#input-meeting')?.focus();
}

function closeTaskModal(): void {
  state.isTaskModalOpen = false;
  state.editingTaskId = null;
  state.formDraft = null;
  state.formError = '';
  renderApp();
}

function attachEvents(): void {
  document
    .querySelectorAll<HTMLButtonElement>('[data-action="open-add"]')
    .forEach((btn) => {
      btn.addEventListener('click', () => openTaskModal(null));
    });

  document
    .querySelectorAll<HTMLButtonElement>('[data-filter]')
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextFilter = btn.dataset.filter as TaskFilter | undefined;
        if (!nextFilter) {
          return;
        }
        state.activeFilter = nextFilter;
        state.confirmDeleteId = null;
        renderApp();
      });
    });

  document
    .querySelectorAll<HTMLButtonElement>('[data-action="toggle-status"]')
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        if (!id) {
          return;
        }
        state.tasks = state.tasks.map((task) =>
          task.id === id
            ? {
              ...task,
              status: task.status === 'completed' ? 'pending' : 'completed',
              updatedAt: Date.now(),
            }
            : task,
        );
        state.confirmDeleteId = null;
        persistTasks();
        renderApp();
      });
    });

  document
    .querySelectorAll<HTMLButtonElement>('[data-action="download-file"]')
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        const target = state.tasks.find((task) => task.id === id);
        if (target?.attachmentFile) {
          triggerFileDownload(target.attachmentFile);
        }
      });
    });

  document
    .querySelectorAll<HTMLButtonElement>('[data-action="edit"]')
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        openTaskModal(btn.dataset.id ?? null);
      });
    });

  document
    .querySelectorAll<HTMLButtonElement>('[data-action="request-delete"]')
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        state.confirmDeleteId = btn.dataset.id ?? null;
        renderApp();
      });
    });

  document
    .querySelectorAll<HTMLButtonElement>('[data-action="cancel-delete"]')
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        state.confirmDeleteId = null;
        renderApp();
      });
    });

  document
    .querySelectorAll<HTMLButtonElement>('[data-action="confirm-delete"]')
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        if (!id) {
          return;
        }
        state.tasks = state.tasks.filter((task) => task.id !== id);
        state.confirmDeleteId = null;
        persistTasks();
        renderApp();
      });
    });

  const taskBackdrop = document.querySelector<HTMLDivElement>(
    '#task-modal-backdrop',
  );
  if (taskBackdrop) {
    taskBackdrop.addEventListener('click', (event) => {
      if (event.target === taskBackdrop) {
        closeTaskModal();
      }
    });
  }

  document
    .querySelector<HTMLButtonElement>('#task-modal-close')
    ?.addEventListener('click', closeTaskModal);
  document
    .querySelector<HTMLButtonElement>('#task-modal-cancel')
    ?.addEventListener('click', closeTaskModal);

  document
    .querySelectorAll<HTMLButtonElement>('[data-attachment-mode]')
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.attachmentMode as AttachmentType | undefined;
        if (!mode || !state.formDraft || state.formDraft.attachmentType === mode) {
          return;
        }
        syncDraftFromDom();
        state.formDraft = {
          ...state.formDraft,
          attachmentType: mode,
        };
        state.formError = '';
        renderApp();
      });
    });

  document
    .querySelector<HTMLButtonElement>('#pick-file-btn')
    ?.addEventListener('click', () => {
      document.querySelector<HTMLInputElement>('#input-file')?.click();
    });

  document
    .querySelector<HTMLButtonElement>('#remove-file-btn')
    ?.addEventListener('click', () => {
      if (!state.formDraft) {
        return;
      }
      syncDraftFromDom();
      state.formDraft = {
        ...state.formDraft,
        attachmentFile: null,
      };
      state.formError = '';
      renderApp();
    });

  const fileInput = document.querySelector<HTMLInputElement>('#input-file');
  if (fileInput) {
    fileInput.addEventListener('change', () => {
      const selectedFile = fileInput.files?.[0];
      if (!selectedFile || !state.formDraft) {
        return;
      }
      syncDraftFromDom();
      void readFileAsAttachment(selectedFile)
        .then((attachment) => {
          if (!state.formDraft) {
            return;
          }
          state.formDraft = {
            ...state.formDraft,
            attachmentFile: attachment,
          };
          state.formError = '';
          renderApp();
        })
        .catch((err: unknown) => {
          state.formError =
            err instanceof Error
              ? err.message
              : 'File gagal diproses.';
          renderApp();
        });
    });
  }

  const taskForm = document.querySelector<HTMLFormElement>('#task-form');
  if (taskForm) {
    taskForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!state.formDraft) {
        return;
      }
      syncDraftFromDom();

      const draft = state.formDraft;
      if (!draft.meeting.trim() || !draft.title.trim()) {
        state.formError = 'Pertemuan ke- dan Judul Tugas wajib diisi.';
        renderApp();
        return;
      }

      const isFileMode = draft.attachmentType === 'file';
      const previousTasks = state.tasks;

      if (state.editingTaskId) {
        const targetId = state.editingTaskId;
        state.tasks = state.tasks.map((task) =>
          task.id === targetId
            ? {
              ...task,
              meeting: draft.meeting.trim(),
              title: draft.title.trim(),
              description: draft.description.trim(),
              attachmentType: isFileMode ? 'file' : 'link',
              attachmentUrl: isFileMode ? '' : sanitizeUrl(draft.attachmentUrl),
              attachmentFile: isFileMode ? draft.attachmentFile : null,
              status: draft.status,
              updatedAt: Date.now(),
            }
            : task,
        );
      } else {
        state.tasks = [createTask(draft), ...state.tasks];
      }

      if (!persistTasks()) {
        state.tasks = previousTasks;
        state.formError =
          'Penyimpanan browser penuh. Gunakan file lebih kecil atau beralih ke Link Tugas.';
        renderApp();
        return;
      }

      closeTaskModal();
    });
  }
}

function renderApp(): void {
  const root = document.querySelector<HTMLDivElement>('#app');
  if (!root) {
    return;
  }

  const counts = computeTaskCounts(state.tasks);
  const visibleTasks = getFilteredTasks(state.tasks, state.activeFilter);

  root.innerHTML = `
    <div class="app-shell">
      <header class="site-header">
        <div class="container header-inner">
          <div class="brand">
            <div class="brand-mark" aria-hidden="true">TN</div>
            <h1 class="brand-name">${escapeHtml(config.appName)}</h1>
          </div>

          <button type="button" class="btn btn-primary" data-action="open-add">
            + Tambah Tugas
          </button>
        </div>
      </header>

      <main class="main-content">
        <div class="container">
          ${renderProfileCard(counts)}

          <div class="toolbar">
            <div class="filter-group" role="tablist" aria-label="Filter status tugas">
              <button
                type="button"
                class="filter-btn ${state.activeFilter === 'all' ? 'is-active' : ''}"
                data-filter="all"
              >
                Semua (${counts.all})
              </button>
              <button
                type="button"
                class="filter-btn ${state.activeFilter === 'completed' ? 'is-active' : ''}"
                data-filter="completed"
              >
                Selesai (${counts.completed})
              </button>
              <button
                type="button"
                class="filter-btn ${state.activeFilter === 'pending' ? 'is-active' : ''}"
                data-filter="pending"
              >
                Belum (${counts.pending})
              </button>
            </div>

          
          </div>

          ${visibleTasks.length > 0
      ? `<section class="task-grid" aria-label="Daftar Tugas">${visibleTasks.map(renderTaskCard).join('')}</section>`
      : renderEmptyState(counts)
    }
        </div>
      </main>

      <footer class="site-footer">
        <div class="container">
          &copy; 2026 Portal Tugas &mdash; Naila Ramadhani
        </div>
      </footer>

      ${renderTaskModal()}
    </div>
  `;

  attachEvents();
}

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && state.isTaskModalOpen) {
    closeTaskModal();
  }
});

renderApp();
