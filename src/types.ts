export interface LessonNote {
  id: string;
  timestampSec: number;
  text: string;
  createdAt: string;
}

export interface Lesson {
  id: string;
  title: string;
  description: string;
  videoUrl: string;
  filename: string;
  fileSizeBytes: number;
  mimeType: string;
  durationSec: number;
  order: number;
  completed: boolean;
  lastPositionSec: number;
  lastWatchedAt: string | null;
  uploadedAt: string;
  isSample?: boolean;
  notes: LessonNote[];
}

export interface Course {
  id: string;
  title: string;
  instructor: string;
  category: string;
  level: string;
  description: string;
  coverUrl: string;
  createdAt: string;
  updatedAt: string;
  lessons: Lesson[];
}

export interface LibraryStats {
  totalCourses: number;
  totalLessons: number;
  completedLessons: number;
  totalDurationSec: number;
  totalStorageBytes: number;
}

export type ChalkColor = 'white' | 'yellow' | 'cyan' | 'rose' | 'mint';

export type ChalkItemKind = 'concept' | 'step' | 'formula' | 'example' | 'tip';

export interface ChalkItem {
  color: ChalkColor;
  kind: ChalkItemKind;
  heading: string;
  body: string;
}

export interface TutorBoardResponse {
  boardTitle: string;
  spokenExplanation: string;
  chalkItems: ChalkItem[];
}

export interface TutorTurn {
  id: string;
  question: string;
  courseTitle?: string;
  lessonTitle?: string;
  response: TutorBoardResponse;
  audioBase64?: string;
  audioMimeType?: string;
  createdAt: string;
}

