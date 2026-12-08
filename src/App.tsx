import { useCallback, useEffect, useMemo, useState } from 'react';
import { TopBar, type AppView } from './components/TopBar';
import { CourseCatalog } from './components/CourseCatalog';
import { VideoTheater } from './components/VideoTheater';
import { UploadStudio } from './components/UploadStudio';
import { FilesLibrary } from './components/FilesLibrary';
import { ChalkboardTutor } from './components/ChalkboardTutor';
import type { Course, LibraryStats } from './types';

export default function App() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<AppView>('catalog');
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [selectedLessonId, setSelectedLessonId] = useState<string | undefined>(undefined);
  const [uploadTargetCourseId, setUploadTargetCourseId] = useState<string | undefined>(undefined);

  const fetchCourses = useCallback(async () => {
    try {
      setErrorMsg(null);
      const res = await fetch('/api/courses');
      if (!res.ok) throw new Error('تعذر تحميل مكتبة الكورسات');
      const data = (await res.json()) as { courses: Course[] };
      setCourses(data.courses || []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ أثناء تحميل البيانات');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCourses();
  }, [fetchCourses]);

  const stats: LibraryStats = useMemo(() => {
    let totalLessons = 0;
    let completedLessons = 0;
    let totalDurationSec = 0;
    let totalStorageBytes = 0;

    for (const c of courses) {
      for (const l of c.lessons) {
        totalLessons += 1;
        if (l.completed) completedLessons += 1;
        totalDurationSec += l.durationSec || 0;
        totalStorageBytes += l.fileSizeBytes || 0;
      }
    }

    return {
      totalCourses: courses.length,
      totalLessons,
      completedLessons,
      totalDurationSec,
      totalStorageBytes,
    };
  }, [courses]);

  const activeCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || courses[0] || null,
    [courses, selectedCourseId],
  );

  const handleOpenCourse = (courseId: string, lessonId?: string) => {
    setSelectedCourseId(courseId);
    setSelectedLessonId(lessonId);
    setActiveView('theater');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenUpload = (targetId?: string) => {
    setUploadTargetCourseId(targetId);
    setActiveView('upload');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleProgressSync = useCallback(
    async (
      courseId: string,
      lessonId: string,
      payload: {
        completed?: boolean;
        lastPositionSec?: number;
        durationSec?: number;
        newNote?: { timestampSec: number; text: string };
      },
    ) => {
      const res = await fetch(
        `/api/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/progress`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      if (res.ok) {
        const data = (await res.json()) as { course: Course };
        setCourses((prev) => prev.map((c) => (c.id === data.course.id ? data.course : c)));
      }
    },
    [],
  );

  const handleDeleteNote = useCallback(
    async (courseId: string, lessonId: string, noteId: string) => {
      const res = await fetch(
        `/api/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/notes/${encodeURIComponent(noteId)}`,
        { method: 'DELETE' },
      );
      if (res.ok) {
        const data = (await res.json()) as { course: Course };
        setCourses((prev) => prev.map((c) => (c.id === data.course.id ? data.course : c)));
      }
    },
    [],
  );

  const handleDeleteLesson = useCallback(async (courseId: string, lessonId: string) => {
    const res = await fetch(
      `/api/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`,
      { method: 'DELETE' },
    );
    if (res.ok) {
      const data = (await res.json()) as { course: Course };
      setCourses((prev) => prev.map((c) => (c.id === data.course.id ? data.course : c)));
    }
  }, []);

  const handleDeleteCourse = useCallback(
    async (courseId: string) => {
      const res = await fetch(`/api/courses/${encodeURIComponent(courseId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setCourses((prev) => prev.filter((c) => c.id !== courseId));
        if (selectedCourseId === courseId) {
          setSelectedCourseId('');
        }
      }
    },
    [selectedCourseId],
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      <TopBar
        activeView={activeView}
        onNavigate={(view) => {
          if (view === 'upload') {
            setUploadTargetCourseId(undefined);
          }
          setActiveView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenUpload={() => handleOpenUpload(undefined)}
      />

      <main className="flex-1">
        {loading ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
            <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          </div>
        ) : errorMsg ? (
          <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-4">
              {errorMsg}
            </p>
            <button
              type="button"
              onClick={() => void fetchCourses()}
              className="px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : activeView === 'theater' && activeCourse ? (
          <VideoTheater
            course={activeCourse}
            initialLessonId={selectedLessonId}
            onBack={() => setActiveView('catalog')}
            onAddLesson={(courseId) => handleOpenUpload(courseId)}
            onProgressSync={handleProgressSync}
            onDeleteNote={handleDeleteNote}
          />
        ) : activeView === 'upload' ? (
          <UploadStudio
            courses={courses}
            initialTargetCourseId={uploadTargetCourseId}
            onSuccess={async (courseId) => {
              await fetchCourses();
              handleOpenCourse(courseId);
            }}
            onCancel={() => setActiveView('catalog')}
          />
        ) : activeView === 'tutor' ? (
          <ChalkboardTutor courses={courses} />
        ) : activeView === 'library' ? (
          <FilesLibrary
            courses={courses}
            stats={stats}
            onPlayLesson={(courseId, lessonId) => handleOpenCourse(courseId, lessonId)}
            onDeleteLesson={handleDeleteLesson}
            onDeleteCourse={handleDeleteCourse}
            onOpenUpload={() => handleOpenUpload(undefined)}
          />
        ) : (
          <CourseCatalog
            courses={courses}
            stats={stats}
            mode={activeView === 'continue' ? 'continue' : 'catalog'}
            onOpenCourse={handleOpenCourse}
            onAddLessonToCourse={(courseId) => handleOpenUpload(courseId)}
            onCreateCourse={() => handleOpenUpload(undefined)}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>مِداد — منصة عرض وإدارة الكورسات المرئية</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveView('catalog')}
              className="hover:text-slate-800 transition-colors cursor-pointer"
            >
              الكورسات
            </button>
            <button
              type="button"
              onClick={() => setActiveView('tutor')}
              className="hover:text-slate-800 transition-colors cursor-pointer"
            >
              المساعد الذكي
            </button>
            <button
              type="button"
              onClick={() => handleOpenUpload(undefined)}
              className="hover:text-slate-800 transition-colors cursor-pointer"
            >
              رفع كورس
            </button>
            <button
              type="button"
              onClick={() => setActiveView('library')}
              className="hover:text-slate-800 transition-colors cursor-pointer"
            >
              إدارة الملفات
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
