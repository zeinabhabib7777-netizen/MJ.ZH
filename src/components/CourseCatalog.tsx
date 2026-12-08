import { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Play, Plus, Search, Video } from 'lucide-react';
import type { Course, LibraryStats } from '../types';
import { formatDuration, getCourseCompletion, getCourseDuration } from '../utils/format';
import { CourseImage } from './CourseImage';

interface CourseCatalogProps {
  courses: Course[];
  stats: LibraryStats;
  mode: 'catalog' | 'continue';
  onOpenCourse: (courseId: string, lessonId?: string) => void;
  onAddLessonToCourse: (courseId: string) => void;
  onCreateCourse: () => void;
}

type SortOption = 'recent' | 'lessons' | 'alpha';

export function CourseCatalog({
  courses,
  stats,
  mode,
  onOpenCourse,
  onAddLessonToCourse,
  onCreateCourse,
}: CourseCatalogProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('الكل');
  const [sortBy, setSortBy] = useState<SortOption>('recent');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(courses.map((c) => c.category).filter(Boolean)));
    return ['الكل', ...unique];
  }, [courses]);

  const inProgressItems = useMemo(() => {
    const items: Array<{
      course: Course;
      lessonId: string;
      lessonTitle: string;
      lastPositionSec: number;
      durationSec: number;
      lastWatchedAt: string;
      completed: boolean;
    }> = [];

    for (const course of courses) {
      for (const lesson of course.lessons) {
        if (lesson.lastWatchedAt || lesson.lastPositionSec > 0 || lesson.completed) {
          items.push({
            course,
            lessonId: lesson.id,
            lessonTitle: lesson.title,
            lastPositionSec: lesson.lastPositionSec,
            durationSec: lesson.durationSec,
            lastWatchedAt: lesson.lastWatchedAt || course.updatedAt,
            completed: lesson.completed,
          });
        }
      }
    }

    return items.sort(
      (a, b) => new Date(b.lastWatchedAt).getTime() - new Date(a.lastWatchedAt).getTime(),
    );
  }, [courses]);

  const featuredCourse = useMemo(() => {
    if (inProgressItems.length > 0) {
      return inProgressItems[0].course;
    }
    return courses[0] ?? null;
  }, [courses, inProgressItems]);

  const filteredCourses = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const baseList =
      mode === 'continue'
        ? courses.filter((c) =>
            c.lessons.some((l) => l.lastWatchedAt || l.lastPositionSec > 0 || l.completed),
          )
        : courses;

    const filtered = baseList.filter((course) => {
      const matchesCategory =
        selectedCategory === 'الكل' || course.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!query) return true;

      const inTitle = course.title.toLowerCase().includes(query);
      const inInstructor = course.instructor.toLowerCase().includes(query);
      const inDesc = course.description.toLowerCase().includes(query);
      const inLessons = course.lessons.some((l) => l.title.toLowerCase().includes(query));
      return inTitle || inInstructor || inDesc || inLessons;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'alpha') {
        return a.title.localeCompare(b.title, 'ar');
      }
      if (sortBy === 'lessons') {
        return b.lessons.length - a.lessons.length;
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [courses, mode, searchQuery, selectedCategory, sortBy]);

  if (mode === 'continue') {
    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
              متابعة التعلّم وسجل المشاهدة
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-slate-600">
              استأنف مشاهدة الدروس من اللحظة التي توقفت عندها أو راجع تقدمك عبر الكورسات.
            </p>
          </div>
          <div className="text-sm text-slate-600 tabular-nums whitespace-nowrap shrink-0">
            تم إكمال <span className="font-semibold text-slate-900">{stats.completedLessons}</span>{' '}
            من أصل <span className="font-semibold text-slate-900">{stats.totalLessons}</span> درس
          </div>
        </div>

        {inProgressItems.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
            <Video className="w-10 h-10 text-slate-400 mx-auto" strokeWidth={1.5} />
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                لم تبدأ مشاهدة أي درس بعد
              </h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                اختر أحد الكورسات المرفوعة أو ارفع فيديوهاتك التعليمية الخاصة لبدء المشاهدة وحفظ التقدم تلقائياً.
              </p>
            </div>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={onCreateCourse}
                className="px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors cursor-pointer"
              >
                رفع كورس جديد
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {inProgressItems.map((item) => {
              const pct =
                item.durationSec > 0
                  ? Math.min(100, Math.round((item.lastPositionSec / item.durationSec) * 100))
                  : item.completed
                    ? 100
                    : 0;

              return (
                <article
                  key={item.lessonId}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-slate-300 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onOpenCourse(item.course.id, item.lessonId)}
                    className="group relative aspect-video w-full overflow-hidden bg-slate-100 text-right cursor-pointer"
                  >
                    <CourseImage
                      src={item.course.coverUrl}
                      alt={item.course.title}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex items-end p-4">
                      <div className="w-full flex items-center justify-between text-white">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>استئناف المشاهدة</span>
                        </span>
                        <span className="font-mono text-xs tabular-nums">
                          {formatDuration(item.lastPositionSec)} / {formatDuration(item.durationSec)}
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="truncate">{item.course.title}</span>
                        <span aria-hidden="true">·</span>
                        <span className="shrink-0">{item.course.category}</span>
                      </div>
                      <h3 className="font-display text-base font-semibold text-slate-900 line-clamp-1">
                        {item.lessonTitle}
                      </h3>
                    </div>

                    <div className="space-y-2 pt-2">
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            item.completed ? 'bg-emerald-600' : 'bg-sky-600'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-600">
                        {item.completed ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>مكتمل</span>
                          </span>
                        ) : (
                          <span className="tabular-nums">التقدّم {pct}%</span>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenCourse(item.course.id, item.lessonId)}
                          className="font-medium text-sky-700 hover:text-sky-800 cursor-pointer"
                        >
                          فتح الدرس
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      {/* 2-Column Balanced Hero Split */}
      {featuredCourse ? (
        <section aria-label="الكورس المميز" className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-500">
                  <span>{featuredCourse.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>المستوى {featuredCourse.level}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{featuredCourse.lessons.length} دروس</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatDuration(getCourseDuration(featuredCourse))}
                  </span>
                </div>

                <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 leading-tight text-balance">
                  {featuredCourse.title}
                </h1>

                <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                  {featuredCourse.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => onOpenCourse(featuredCourse.id)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-sky-600"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>مشاهدة الكورس الآن</span>
                </button>

                <button
                  type="button"
                  onClick={onCreateCourse}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة كورس جديد</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 relative min-h-[240px] lg:min-h-[340px] bg-slate-100">
              <CourseImage
                src={featuredCourse.coverUrl}
                alt={featuredCourse.title}
                className="w-full h-full lg:h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent flex items-end justify-between p-6 text-white">
                <div className="space-y-0.5">
                  <div className="text-xs text-slate-200">المحاضر</div>
                  <div className="text-sm font-semibold">{featuredCourse.instructor}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenCourse(featuredCourse.id)}
                  aria-label={`تشغيل ${featuredCourse.title}`}
                  className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-white text-slate-900 hover:bg-sky-50 transition-transform hover:scale-105 cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                </button>
              </div>
            </div>
          </div>

          {/* Full-width 4-column summary strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
              <div className="text-xs text-slate-500">الكورسات المرفوعة</div>
              <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                {stats.totalCourses}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
              <div className="text-xs text-slate-500">إجمالي الفيديوهات</div>
              <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                {stats.totalLessons}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
              <div className="text-xs text-slate-500">الدروس المكتملة</div>
              <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                {stats.completedLessons}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
              <div className="text-xs text-slate-500">مدة المحتوى المرئي</div>
              <div className="mt-1 font-mono text-2xl font-medium text-slate-900 tabular-nums">
                {formatDuration(stats.totalDurationSec)}
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
          <Video className="w-10 h-10 text-slate-400 mx-auto" strokeWidth={1.5} />
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-bold text-slate-900">
              مكتبة الكورسات فارغة حالياً
            </h1>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              ابدأ برفع أول كورس تعليمي وإضافة دروس الفيديو الخاصة بك لعرضها ومتابعتها هنا.
            </p>
          </div>
          <button
            type="button"
            onClick={onCreateCourse}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>رفع أول كورس</span>
          </button>
        </section>
      )}

      {/* Search & Category Filter Bar */}
      <section aria-label="تصفية الكورسات" className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
              مكتبة الكورسات المرئية
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              اختر كورساً لبدء المشاهدة أو أضف دروس فيديو جديدة مباشرة.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن كورس أو درس..."
                aria-label="ابحث عن كورس أو درس"
                className="w-full pr-9 pl-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="ترتيب الكورسات"
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              <option value="recent">الأحدث تحديثاً</option>
              <option value="lessons">الأكثر دروساً</option>
              <option value="alpha">الترتيب الأبجدي</option>
            </select>
          </div>
        </div>

        {/* Interactive Category Segmented Controls */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Courses Grid */}
        {filteredCourses.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
            <p className="text-sm text-slate-600">
              لم يتم العثور على كورسات مطابقة لبحثك الحالي.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('الكل');
              }}
              className="px-4 py-2 text-sm font-medium text-sky-700 hover:bg-sky-50 rounded-lg transition-colors cursor-pointer"
            >
              إعادة ضبط الفلترة
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCourses.map((course) => {
              const totalSec = getCourseDuration(course);
              const completion = getCourseCompletion(course);

              return (
                <article
                  key={course.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-slate-300 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onOpenCourse(course.id)}
                    className="group relative aspect-video w-full overflow-hidden bg-slate-100 cursor-pointer text-right"
                  >
                    <CourseImage
                      src={course.coverUrl}
                      alt={course.title}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-80 group-hover:opacity-95 transition-opacity flex items-end justify-between p-4 text-white">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>
                          {course.lessons.length > 0 ? 'تشغيل الدروس' : 'لا توجد دروس بعد'}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{formatDuration(totalSec)}</span>
                      </span>
                    </div>
                  </button>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      {/* Unboxed metadata line */}
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span>{course.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{course.level}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{course.lessons.length} دروس</span>
                      </div>

                      <h3 className="font-display text-lg font-semibold text-slate-900 leading-snug line-clamp-2">
                        <button
                          type="button"
                          onClick={() => onOpenCourse(course.id)}
                          className="text-right hover:text-sky-700 transition-colors cursor-pointer"
                        >
                          {course.title}
                        </button>
                      </h3>

                      <p className="text-xs font-medium text-slate-700">{course.instructor}</p>

                      <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                        {course.description}
                      </p>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-slate-100">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs text-slate-600">
                          <span className="tabular-nums">
                            مكتمل {completion.completed} من {completion.total}
                          </span>
                          <span className="font-mono tabular-nums">{completion.percent}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              completion.percent === 100 && completion.total > 0
                                ? 'bg-emerald-600'
                                : 'bg-sky-600'
                            }`}
                            style={{ width: `${completion.percent}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onOpenCourse(course.id)}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          فتح الكورس
                        </button>

                        <button
                          type="button"
                          onClick={() => onAddLessonToCourse(course.id)}
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 hover:text-sky-700 hover:bg-sky-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>رفع درس</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
