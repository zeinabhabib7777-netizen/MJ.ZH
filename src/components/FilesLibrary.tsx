import { useMemo, useState } from 'react';
import { CheckCircle2, Play, Plus, Search, Trash2 } from 'lucide-react';
import type { Course, LibraryStats } from '../types';
import { formatArabicDate, formatDuration, formatFileSize } from '../utils/format';

interface FilesLibraryProps {
  courses: Course[];
  stats: LibraryStats;
  onPlayLesson: (courseId: string, lessonId: string) => void;
  onDeleteLesson: (courseId: string, lessonId: string) => Promise<void>;
  onDeleteCourse: (courseId: string) => Promise<void>;
  onOpenUpload: () => void;
}

export function FilesLibrary({
  courses,
  stats,
  onPlayLesson,
  onDeleteLesson,
  onDeleteCourse,
  onOpenUpload,
}: FilesLibraryProps) {
  const [query, setQuery] = useState('');
  const [confirmDeleteLessonId, setConfirmDeleteLessonId] = useState<string | null>(null);
  const [confirmDeleteCourseId, setConfirmDeleteCourseId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const flatRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows: Array<{
      course: Course;
      lessonId: string;
      lessonTitle: string;
      filename: string;
      durationSec: number;
      fileSizeBytes: number;
      uploadedAt: string;
      completed: boolean;
    }> = [];

    for (const course of courses) {
      for (const lesson of course.lessons) {
        const matches =
          !q ||
          lesson.title.toLowerCase().includes(q) ||
          lesson.filename.toLowerCase().includes(q) ||
          course.title.toLowerCase().includes(q);
        if (matches) {
          rows.push({
            course,
            lessonId: lesson.id,
            lessonTitle: lesson.title,
            filename: lesson.filename,
            durationSec: lesson.durationSec,
            fileSizeBytes: lesson.fileSizeBytes,
            uploadedAt: lesson.uploadedAt,
            completed: lesson.completed,
          });
        }
      }
    }
    return rows;
  }, [courses, query]);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            مكتبة الملفات والفيديوهات المرفوعة
          </h1>
          <p className="mt-1 text-sm sm:text-base text-slate-600">
            إدارة جميع ملفات الفيديو المرفوعة، استعراض الأحجام والمدد الزمنية، أو حذف الكورسات.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenUpload}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>رفع ملفات جديدة</span>
        </button>
      </div>

      {/* Storage & Library Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <div className="text-xs text-slate-500">إجمالي الكورسات</div>
          <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {stats.totalCourses}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <div className="text-xs text-slate-500">ملفات الفيديو</div>
          <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {stats.totalLessons}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <div className="text-xs text-slate-500">المدة الكلية</div>
          <div className="mt-1 font-mono text-2xl font-medium text-slate-900 tabular-nums">
            {formatDuration(stats.totalDurationSec)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <div className="text-xs text-slate-500">المساحة المستخدمة</div>
          <div className="mt-1 font-mono text-2xl font-medium text-slate-900 tabular-nums">
            {formatFileSize(stats.totalStorageBytes)}
          </div>
        </div>
      </div>

      {/* Videos Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-slate-900">
            سجل الدروس المرئية
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="بحث باسم الدرس أو الملف..."
              aria-label="بحث في الملفات"
              className="w-full pr-9 pl-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
        </div>

        {flatRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            لا توجد ملفات فيديو مطابقة لعرضها.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-medium">الدرس</th>
                  <th className="py-3 px-4 font-medium">الكورس</th>
                  <th className="py-3 px-4 font-medium">المدة</th>
                  <th className="py-3 px-4 font-medium">الحجم</th>
                  <th className="py-3 px-4 font-medium">الحالة</th>
                  <th className="py-3 px-4 font-medium">تاريخ الرفع</th>
                  <th className="py-3 px-4 font-medium text-left">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {flatRows.map((row) => {
                  const confirming = confirmDeleteLessonId === row.lessonId;
                  const isBusy = busyId === row.lessonId;

                  return (
                    <tr key={row.lessonId} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{row.lessonTitle}</div>
                        <div className="font-mono text-xs text-slate-400 truncate max-w-[220px]">
                          {row.filename}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">{row.course.title}</td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-700 tabular-nums">
                        {formatDuration(row.durationSec)}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-700 tabular-nums">
                        {formatFileSize(row.fileSizeBytes)}
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        {row.completed ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>مكتمل</span>
                          </span>
                        ) : (
                          <span className="text-slate-500">قيد المشاهدة</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500 tabular-nums">
                        {formatArabicDate(row.uploadedAt)}
                      </td>
                      <td className="py-3.5 px-4 text-left">
                        {confirming ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyId(row.lessonId);
                                try {
                                  await onDeleteLesson(row.course.id, row.lessonId);
                                  setConfirmDeleteLessonId(null);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                            >
                              تأكيد الحذف
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteLessonId(null)}
                              className="px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onPlayLesson(row.course.id, row.lessonId)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-sky-700 hover:bg-sky-50 rounded transition-colors cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>تشغيل</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteLessonId(row.lessonId)}
                              aria-label={`حذف ${row.lessonTitle}`}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Courses Management List */}
      {courses.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              إدارة الكورسات
            </h2>
          </div>
          <ul className="divide-y divide-slate-100">
            {courses.map((course) => {
              const confirming = confirmDeleteCourseId === course.id;
              return (
                <li
                  key={course.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="font-medium text-slate-900">{course.title}</div>
                    <div className="text-xs text-slate-500 flex items-center gap-2">
                      <span>{course.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{course.instructor}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{course.lessons.length} دروس</span>
                    </div>
                  </div>

                  {confirming ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-red-700">سيتم حذف الكورس ودروسه:</span>
                      <button
                        type="button"
                        disabled={busyId === course.id}
                        onClick={async () => {
                          setBusyId(course.id);
                          try {
                            await onDeleteCourse(course.id);
                            setConfirmDeleteCourseId(null);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
                      >
                        تأكيد الحذف
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCourseId(null)}
                        className="px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteCourseId(course.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors self-start sm:self-auto cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف الكورس</span>
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
