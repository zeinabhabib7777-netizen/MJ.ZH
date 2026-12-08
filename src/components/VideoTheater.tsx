import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookmarkPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  MessageSquare,
  PictureInPicture2,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Course, Lesson } from '../types';
import { formatDuration, formatFileSize } from '../utils/format';
import { ChalkboardTutor } from './ChalkboardTutor';

interface VideoTheaterProps {
  course: Course;
  initialLessonId?: string;
  onBack: () => void;
  onAddLesson: (courseId: string) => void;
  onProgressSync: (
    courseId: string,
    lessonId: string,
    payload: {
      completed?: boolean;
      lastPositionSec?: number;
      durationSec?: number;
      newNote?: { timestampSec: number; text: string };
    },
  ) => Promise<void>;
  onDeleteNote: (courseId: string, lessonId: string, noteId: string) => Promise<void>;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

export function VideoTheater({
  course,
  initialLessonId,
  onBack,
  onAddLesson,
  onProgressSync,
  onDeleteNote,
}: VideoTheaterProps) {
  const [selectedLessonId, setSelectedLessonId] = useState<string>(() => {
    if (initialLessonId && course.lessons.some((l) => l.id === initialLessonId)) {
      return initialLessonId;
    }
    const firstIncomplete = course.lessons.find((l) => !l.completed);
    return firstIncomplete?.id || course.lessons[0]?.id || '';
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [autoNext, setAutoNext] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [noteInput, setNoteInput] = useState<string>('');
  const [savingNote, setSavingNote] = useState<boolean>(false);
  const [showTutor, setShowTutor] = useState<boolean>(false);
  const lastSavedSecRef = useRef<number>(-1);
  const tutorSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialLessonId && course.lessons.some((l) => l.id === initialLessonId)) {
      setSelectedLessonId(initialLessonId);
    } else if (!course.lessons.some((l) => l.id === selectedLessonId)) {
      setSelectedLessonId(course.lessons[0]?.id || '');
    }
  }, [course, initialLessonId, selectedLessonId]);

  const activeLessonIndex = course.lessons.findIndex((l) => l.id === selectedLessonId);
  const activeLesson: Lesson | undefined =
    activeLessonIndex >= 0 ? course.lessons[activeLessonIndex] : course.lessons[0];

  const completedCount = course.lessons.filter((l) => l.completed).length;
  const courseProgressPct =
    course.lessons.length > 0 ? Math.round((completedCount / course.lessons.length) * 100) : 0;

  // Apply playback rate when video changes or rate updates
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, activeLesson?.id]);

  // Restore saved playback position on lesson load
  const handleLoadedMetadata = useCallback(() => {
    const vid = videoRef.current;
    if (!vid || !activeLesson) return;

    vid.playbackRate = playbackRate;

    if (
      activeLesson.lastPositionSec > 0 &&
      activeLesson.lastPositionSec < (vid.duration || Infinity) - 1
    ) {
      vid.currentTime = activeLesson.lastPositionSec;
      setCurrentTime(activeLesson.lastPositionSec);
    } else {
      setCurrentTime(0);
    }

    if (
      (!activeLesson.durationSec || activeLesson.durationSec === 0) &&
      Number.isFinite(vid.duration) &&
      vid.duration > 0
    ) {
      void onProgressSync(course.id, activeLesson.id, {
        durationSec: Math.round(vid.duration),
      });
    }
  }, [activeLesson, course.id, onProgressSync, playbackRate]);

  const handleTimeUpdate = useCallback(() => {
    const vid = videoRef.current;
    if (!vid || !activeLesson) return;
    const sec = Math.floor(vid.currentTime);
    setCurrentTime(sec);

    if (sec > 0 && Math.abs(sec - lastSavedSecRef.current) >= 4) {
      lastSavedSecRef.current = sec;
      void onProgressSync(course.id, activeLesson.id, { lastPositionSec: sec });
    }
  }, [activeLesson, course.id, onProgressSync]);

  const handleVideoPause = useCallback(() => {
    const vid = videoRef.current;
    if (!vid || !activeLesson) return;
    const sec = Math.floor(vid.currentTime);
    if (sec !== lastSavedSecRef.current) {
      lastSavedSecRef.current = sec;
      void onProgressSync(course.id, activeLesson.id, { lastPositionSec: sec });
    }
  }, [activeLesson, course.id, onProgressSync]);

  const handleVideoEnded = useCallback(async () => {
    if (!activeLesson) return;
    const vid = videoRef.current;
    const finalSec = vid && Number.isFinite(vid.duration) ? Math.floor(vid.duration) : activeLesson.durationSec;

    await onProgressSync(course.id, activeLesson.id, {
      completed: true,
      lastPositionSec: finalSec,
    });

    if (autoNext && activeLessonIndex >= 0 && activeLessonIndex < course.lessons.length - 1) {
      const nextLesson = course.lessons[activeLessonIndex + 1];
      setSelectedLessonId(nextLesson.id);
    }
  }, [activeLesson, activeLessonIndex, autoNext, course.id, course.lessons, onProgressSync]);

  const seekBy = (delta: number) => {
    const vid = videoRef.current;
    if (!vid) return;
    const next = Math.max(0, Math.min(vid.duration || 0, vid.currentTime + delta));
    vid.currentTime = next;
    setCurrentTime(Math.floor(next));
  };

  const jumpToTimestamp = (sec: number) => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = sec;
    setCurrentTime(sec);
    void vid.play().catch(() => {});
  };

  const handlePictureInPicture = async () => {
    const vid = videoRef.current;
    if (!vid || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await vid.requestPictureInPicture();
      }
    } catch {
      // ignore if browser blocks PiP
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLesson || !noteInput.trim()) return;
    setSavingNote(true);
    try {
      const timestampSec = videoRef.current ? Math.floor(videoRef.current.currentTime) : currentTime;
      await onProgressSync(course.id, activeLesson.id, {
        newNote: { timestampSec, text: noteInput.trim() },
      });
      setNoteInput('');
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة للكورسات</span>
          </button>
          <span aria-hidden="true" className="text-slate-300">
            /
          </span>
          <h1 className="font-display text-base sm:text-lg font-semibold text-slate-900 truncate">
            {course.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeLesson && (
            <button
              type="button"
              onClick={() => {
                setShowTutor((prev) => {
                  const next = !prev;
                  if (next) {
                    videoRef.current?.pause();
                    window.setTimeout(() => {
                      tutorSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 80);
                  }
                  return next;
                });
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showTutor
                  ? 'bg-emerald-700 border-emerald-700 text-white'
                  : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>{showTutor ? 'إخفاء سبورة المساعد' : 'اسأل المساعد على السبورة'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onAddLesson(course.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>إضافة فيديو لهذا الكورس</span>
          </button>
        </div>
      </div>

      {course.lessons.length === 0 || !activeLesson ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900">
            لا توجد فيديوهات مرفوعة في هذا الكورس بعد
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            ارفع أول درس فيديو بصيغة MP4 أو WebM أو MOV ليظهر مباشرة في مشغّل الدروس.
          </p>
          <button
            type="button"
            onClick={() => onAddLesson(course.id)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>رفع أول فيديو</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Primary Video Stage (~68% width) */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-slate-950 rounded-xl overflow-hidden border border-slate-900">
              <div className="aspect-video w-full bg-black flex items-center justify-center">
                <video
                  key={activeLesson.id}
                  ref={videoRef}
                  src={activeLesson.videoUrl}
                  poster={course.coverUrl}
                  controls
                  playsInline
                  preload="metadata"
                  onLoadedMetadata={handleLoadedMetadata}
                  onTimeUpdate={handleTimeUpdate}
                  onPause={handleVideoPause}
                  onEnded={() => void handleVideoEnded()}
                  className="w-full h-full object-contain"
                />
              </div>

              {/* Studio Playback Toolbar */}
              <div className="px-4 py-3 bg-slate-900 text-slate-200 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 text-xs">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => seekBy(-10)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span className="tabular-nums">10 ث</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => seekBy(10)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="tabular-nums">10 ث</span>
                  </button>

                  <div className="hidden sm:flex items-center gap-1 pr-2 border-r border-slate-800">
                    <span className="text-slate-400">السرعة:</span>
                    {SPEED_OPTIONS.map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => setPlaybackRate(rate)}
                        className={`px-2 py-1 rounded font-mono tabular-nums transition-colors cursor-pointer ${
                          playbackRate === rate
                            ? 'bg-sky-600 text-white'
                            : 'text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {rate}x
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoNext}
                      onChange={(e) => setAutoNext(e.target.checked)}
                      className="rounded border-slate-600 text-sky-600 focus:ring-sky-600"
                    />
                    <span className="text-slate-300">انتقال تلقائي للتالي</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => void handlePictureInPicture()}
                    aria-label="وضع نافذة عائمة"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <PictureInPicture2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">صورة داخل صورة</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Active Lesson Metadata & Actions */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="tabular-nums">
                      الدرس {String(activeLesson.order).padStart(2, '0')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      المدة {formatDuration(activeLesson.durationSec)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      الحجم {formatFileSize(activeLesson.fileSizeBytes)}
                    </span>
                  </div>

                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                    {activeLesson.title}
                  </h2>

                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    {activeLesson.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    void onProgressSync(course.id, activeLesson.id, {
                      completed: !activeLesson.completed,
                    })
                  }
                  className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeLesson.completed
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {activeLesson.completed ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>مكتمل</span>
                    </>
                  ) : (
                    <>
                      <Circle className="w-4 h-4 text-slate-400" />
                      <span>تحديد كمكتمل</span>
                    </>
                  )}
                </button>
              </div>

              {/* Prev / Next Lesson Controls */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                <button
                  type="button"
                  disabled={activeLessonIndex <= 0}
                  onClick={() => {
                    if (activeLessonIndex > 0) {
                      setSelectedLessonId(course.lessons[activeLessonIndex - 1].id);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span>الدرس السابق</span>
                </button>

                <span className="text-xs text-slate-500 tabular-nums">
                  {activeLessonIndex + 1} من {course.lessons.length}
                </span>

                <button
                  type="button"
                  disabled={activeLessonIndex >= course.lessons.length - 1}
                  onClick={() => {
                    if (activeLessonIndex < course.lessons.length - 1) {
                      setSelectedLessonId(course.lessons[activeLessonIndex + 1].id);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <span>الدرس التالي</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Timestamped Lesson Notes */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-lg font-semibold text-slate-900">
                    ملاحظات الدرس الزمنية
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    دوّن ملاحظاتك مربوطة بالتوقيت الدقيق في الفيديو للرجوع إليها بنقرة واحدة.
                  </p>
                </div>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  الوقت الحالي {formatDuration(currentTime)}
                </span>
              </div>

              <form onSubmit={(e) => void handleAddNote(e)} className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="اكتب ملاحظتك حول هذه النقطة في الفيديو..."
                  className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
                <button
                  type="submit"
                  disabled={savingNote || !noteInput.trim()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <BookmarkPlus className="w-4 h-4" />
                  <span className="tabular-nums">حفظ عند {formatDuration(currentTime)}</span>
                </button>
              </form>

              {activeLesson.notes.length === 0 ? (
                <p className="text-sm text-slate-500 py-2">
                  لا توجد ملاحظات مسجلة لهذا الدرس حتى الآن.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {activeLesson.notes.map((note) => (
                    <li key={note.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => jumpToTimestamp(note.timestampSec)}
                          className="font-mono text-xs font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 px-2.5 py-1 rounded transition-colors tabular-nums shrink-0 cursor-pointer"
                        >
                          {formatDuration(note.timestampSec)}
                        </button>
                        <p className="text-sm text-slate-700 leading-relaxed">{note.text}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteNote(course.id, activeLesson.id, note.id)}
                        aria-label="حذف الملاحظة"
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {showTutor && (
              <div
                ref={tutorSectionRef}
                className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6"
              >
                <ChalkboardTutor
                  compact
                  courseContext={{
                    courseTitle: course.title,
                    lessonTitle: activeLesson.title,
                    lessonDescription: activeLesson.description,
                    currentTimeSec: currentTime,
                  }}
                  onBeforeAudioPlay={() => videoRef.current?.pause()}
                />
              </div>
            )}
          </div>

          {/* Curriculum Playlist Sidebar (~32% width) */}
          <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden lg:sticky lg:top-24">
            <div className="p-5 border-b border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-slate-900">محتوى الكورس</h3>
                <span className="text-xs text-slate-500 tabular-nums">
                  {completedCount} / {course.lessons.length} مكتمل
                </span>
              </div>
              <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    courseProgressPct === 100 ? 'bg-emerald-600' : 'bg-sky-600'
                  }`}
                  style={{ width: `${courseProgressPct}%` }}
                />
              </div>
              <p className="text-xs text-slate-500">المحاضر: {course.instructor}</p>
            </div>

            <ul className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {course.lessons.map((lesson, idx) => {
                const isSelected = lesson.id === activeLesson.id;
                return (
                  <li key={lesson.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedLessonId(lesson.id)}
                      className={`w-full text-right px-5 py-4 flex items-start gap-3 transition-colors cursor-pointer ${
                        isSelected ? 'bg-sky-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="mt-0.5 shrink-0">
                        {isSelected ? (
                          <Play className="w-4 h-4 text-sky-600 fill-current" />
                        ) : lesson.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <span className="font-mono text-xs text-slate-400 tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div
                          className={`text-sm font-medium leading-snug ${
                            isSelected ? 'text-sky-800 font-semibold' : 'text-slate-900'
                          }`}
                        >
                          {String(idx + 1).padStart(2, '0')}. {lesson.title}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono tabular-nums">
                            {formatDuration(lesson.durationSec)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatFileSize(lesson.fileSizeBytes)}
                          </span>
                          {lesson.completed && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-emerald-700 font-medium">مكتمل</span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="p-4 border-t border-slate-200 bg-slate-50">
              <button
                type="button"
                onClick={() => onAddLesson(course.id)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>رفع درس جديد لهذا الكورس</span>
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
