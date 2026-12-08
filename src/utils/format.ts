import type { Course } from '../types';

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  const gb = mb / 1024;
  return `${gb.toFixed(2)} GB`;
}

export function formatArabicDate(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat('ar-SA', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(isoDate));
  } catch {
    return isoDate.slice(0, 10);
  }
}

export function getCourseDuration(course: Course): number {
  return course.lessons.reduce((acc, lesson) => acc + (lesson.durationSec || 0), 0);
}

export function getCourseCompletion(course: Course): {
  completed: number;
  total: number;
  percent: number;
} {
  const total = course.lessons.length;
  if (total === 0) return { completed: 0, total: 0, percent: 0 };
  const completed = course.lessons.filter((l) => l.completed).length;
  const percent = Math.round((completed / total) * 100);
  return { completed, total, percent };
}

export function extractVideoDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';

    const cleanup = () => {
      URL.revokeObjectURL(url);
      video.removeAttribute('src');
    };

    const timer = window.setTimeout(() => {
      cleanup();
      resolve(0);
    }, 4000);

    video.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const dur = Number.isFinite(video.duration) ? Math.round(video.duration) : 0;
      cleanup();
      resolve(dur);
    };

    video.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      resolve(0);
    };

    video.src = url;
  });
}
