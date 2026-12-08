import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Film, FolderPlus, ImagePlus, Trash2, Upload, Video } from 'lucide-react';
import type { Course } from '../types';
import { extractVideoDuration, formatDuration, formatFileSize } from '../utils/format';

interface UploadStudioProps {
  courses: Course[];
  initialTargetCourseId?: string;
  onSuccess: (courseId: string) => void;
  onCancel: () => void;
}

interface QueuedVideo {
  id: string;
  file: File;
  title: string;
  description: string;
  durationSec: number;
}

const PRESET_COVERS = [
  {
    url: '/src/assets/images/course_ui_architecture_1796538007903.jpg',
    label: 'التصميم والشبكات',
  },
  {
    url: '/src/assets/images/course_fullstack_eng_1796538007678.jpg',
    label: 'البرمجة والتقنية',
  },
  {
    url: '/src/assets/images/course_video_production_1796538008699.jpg',
    label: 'الإنتاج المرئي',
  },
  {
    url: '/src/assets/images/course_product_strategy_1796538007842.jpg',
    label: 'المنتجات والأعمال',
  },
];

const CATEGORY_SUGGESTIONS = [
  'التصميم والإبداع',
  'التطوير والبرمجة',
  'إنتاج الفيديو',
  'الأعمال والإدارة',
  'البيانات والذكاء التقني',
];

export function UploadStudio({
  courses,
  initialTargetCourseId,
  onSuccess,
  onCancel,
}: UploadStudioProps) {
  const [mode, setMode] = useState<'new' | 'existing'>(
    initialTargetCourseId && courses.some((c) => c.id === initialTargetCourseId) ? 'existing' : 'new',
  );
  const [targetCourseId, setTargetCourseId] = useState<string>(
    initialTargetCourseId || courses[0]?.id || '',
  );

  // New course fields
  const [title, setTitle] = useState('');
  const [instructor, setInstructor] = useState('');
  const [category, setCategory] = useState(CATEGORY_SUGGESTIONS[1]);
  const [level, setLevel] = useState('متوسط');
  const [description, setDescription] = useState('');
  const [presetCover, setPresetCover] = useState(PRESET_COVERS[1].url);
  const [customCoverFile, setCustomCoverFile] = useState<File | null>(null);
  const [customCoverPreview, setCustomCoverPreview] = useState<string>('');

  // Queued videos
  const [queuedVideos, setQueuedVideos] = useState<QueuedVideo[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [completedCourseId, setCompletedCourseId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialTargetCourseId && courses.some((c) => c.id === initialTargetCourseId)) {
      setMode('existing');
      setTargetCourseId(initialTargetCourseId);
    }
  }, [initialTargetCourseId, courses]);

  useEffect(() => {
    return () => {
      if (customCoverPreview) {
        URL.revokeObjectURL(customCoverPreview);
      }
    };
  }, [customCoverPreview]);

  const appendVideoFiles = async (fileList: FileList | File[]) => {
    setErrorMsg(null);
    const incoming = Array.from(fileList).filter(
      (f) =>
        f.type.startsWith('video/') ||
        /\.(mp4|webm|mov|m4v|ogg|ogv)$/i.test(f.name),
    );

    if (incoming.length === 0) {
      setErrorMsg('يرجى اختيار ملفات فيديو صالحة بصيغة MP4 أو WebM أو MOV.');
      return;
    }

    const enriched: QueuedVideo[] = await Promise.all(
      incoming.map(async (file) => {
        const dur = await extractVideoDuration(file);
        const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
        return {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          title: baseName || 'درس فيديو جديد',
          description: '',
          durationSec: dur,
        };
      }),
    );

    setQueuedVideos((prev) => [...prev, ...enriched]);
  };

  const handleCoverPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customCoverPreview) {
      URL.revokeObjectURL(customCoverPreview);
    }
    setCustomCoverFile(file);
    setCustomCoverPreview(URL.createObjectURL(file));
  };

  const uploadLessonsWithProgress = (courseId: string, videos: QueuedVideo[]) => {
    return new Promise<void>((resolve, reject) => {
      const formData = new FormData();
      const metadata = videos.map((v) => ({
        title: v.title.trim(),
        description: v.description.trim(),
        durationSec: v.durationSec,
      }));
      formData.append('metadata', JSON.stringify(metadata));
      for (const item of videos) {
        formData.append('videos', item.file);
      }

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `/api/courses/${encodeURIComponent(courseId)}/lessons`);

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
          setUploadPct(pct);
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          setUploadPct(100);
          resolve();
        } else {
          try {
            const parsed = JSON.parse(xhr.responseText) as { error?: string };
            reject(new Error(parsed.error || 'تعذر رفع ملفات الفيديو'));
          } catch {
            reject(new Error('تعذر رفع ملفات الفيديو'));
          }
        }
      };

      xhr.onerror = () => reject(new Error('تعذر الاتصال بالخادم أثناء الرفع'));
      xhr.send(formData);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (mode === 'new' && !title.trim()) {
      setErrorMsg('يرجى إدخال عنوان الكورس.');
      return;
    }

    if (mode === 'existing' && !targetCourseId) {
      setErrorMsg('يرجى اختيار الكورس المستهدف.');
      return;
    }

    if (mode === 'existing' && queuedVideos.length === 0) {
      setErrorMsg('يرجى إضافة ملف فيديو واحد على الأقل للرفع.');
      return;
    }

    setUploading(true);
    setUploadPct(0);

    try {
      let courseId = targetCourseId;

      if (mode === 'new') {
        const courseForm = new FormData();
        courseForm.append('title', title.trim());
        courseForm.append('instructor', instructor.trim() || 'مدرب مستقل');
        courseForm.append('category', category.trim() || 'التطوير والبرمجة');
        courseForm.append('level', level);
        courseForm.append('description', description.trim());
        courseForm.append('presetCover', presetCover);
        if (customCoverFile) {
          courseForm.append('cover', customCoverFile);
        }

        const res = await fetch('/api/courses', {
          method: 'POST',
          body: courseForm,
        });
        const data = (await res.json()) as { course?: Course; error?: string };
        if (!res.ok || !data.course) {
          throw new Error(data.error || 'فشل إنشاء الكورس');
        }
        courseId = data.course.id;
      }

      if (queuedVideos.length > 0) {
        await uploadLessonsWithProgress(courseId, queuedVideos);
      } else {
        setUploadPct(100);
      }

      setCompletedCourseId(courseId);
      setQueuedVideos([]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء الرفع');
    } finally {
      setUploading(false);
    }
  };

  if (completedCourseId) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-slate-900">
              تم حفظ ورفع المحتوى بنجاح
            </h1>
            <p className="text-sm text-slate-600">
              أصبحت الفيديوهات جاهزة الآن للبث والمشاهدة الفورية داخل مشغّل الدروس.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onSuccess(completedCourseId)}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors cursor-pointer"
            >
              فتح الكورس والمشاهدة الآن
            </button>
            <button
              type="button"
              onClick={() => {
                setCompletedCourseId(null);
                setTitle('');
                setDescription('');
                setUploadPct(0);
              }}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              رفع كورس أو دروس إضافية
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            استوديو رفع الكورسات والفيديوهات
          </h1>
          <p className="mt-1 text-sm sm:text-base text-slate-600">
            أنشئ كورساً جديداً أو أضف ملفات فيديو متعددة إلى أي كورس موجود في مكتبتك.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setMode('new')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'new' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FolderPlus className="w-4 h-4" />
            <span>كورس جديد</span>
          </button>
          <button
            type="button"
            disabled={courses.length === 0}
            onClick={() => setMode('existing')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer ${
              mode === 'existing'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Video className="w-4 h-4" />
            <span>إضافة لكورس حالي</span>
          </button>
        </div>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-8">
        {errorMsg && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm"
          >
            {errorMsg}
          </div>
        )}

        {/* Course Selection or Creation */}
        {mode === 'existing' ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <label
              htmlFor="target-course"
              className="block text-sm font-semibold text-slate-900"
            >
              اختر الكورس المراد إضافة الفيديوهات إليه
            </label>
            <select
              id="target-course"
              value={targetCourseId}
              onChange={(e) => setTargetCourseId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.lessons.length} دروس)
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <h2 className="font-display text-lg font-semibold text-slate-900">بيانات الكورس</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="sm:col-span-2 space-y-1.5">
                <label htmlFor="course-title" className="block text-sm font-medium text-slate-700">
                  عنوان الكورس
                </label>
                <input
                  id="course-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: أساسيات بناء واجهات React الحديثة"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="course-instructor"
                  className="block text-sm font-medium text-slate-700"
                >
                  اسم المحاضر
                </label>
                <input
                  id="course-instructor"
                  type="text"
                  value={instructor}
                  onChange={(e) => setInstructor(e.target.value)}
                  placeholder="مثال: م. أحمد السالم"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="course-category"
                    className="block text-sm font-medium text-slate-700"
                  >
                    التصنيف
                  </label>
                  <select
                    id="course-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
                  >
                    {CATEGORY_SUGGESTIONS.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="course-level" className="block text-sm font-medium text-slate-700">
                    المستوى
                  </label>
                  <select
                    id="course-level"
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
                  >
                    <option value="مبتدئ">مبتدئ</option>
                    <option value="متوسط">متوسط</option>
                    <option value="متقدم">متقدم</option>
                  </select>
                </div>
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label htmlFor="course-desc" className="block text-sm font-medium text-slate-700">
                  وصف الكورس
                </label>
                <textarea
                  id="course-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="ملخص سريع حول محاور الكورس ومخرجاته التعليمية..."
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>
            </div>

            {/* Cover Selection */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm font-medium text-slate-700">غلاف الكورس</span>
                <button
                  type="button"
                  onClick={() => coverInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 hover:text-sky-800 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>رفع صورة غلاف مخصصة</span>
                </button>
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleCoverPick}
                  className="hidden"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {customCoverPreview ? (
                  <div className="relative aspect-video rounded-lg overflow-hidden ring-2 ring-sky-600">
                    <img
                      src={customCoverPreview}
                      alt="غلاف مخصص"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(customCoverPreview);
                        setCustomCoverFile(null);
                        setCustomCoverPreview('');
                      }}
                      className="absolute top-1.5 left-1.5 bg-slate-900/80 text-white text-[11px] px-2 py-0.5 rounded cursor-pointer"
                    >
                      إزالة
                    </button>
                  </div>
                ) : null}

                {PRESET_COVERS.map((item) => {
                  const selected = !customCoverPreview && presetCover === item.url;
                  return (
                    <button
                      key={item.url}
                      type="button"
                      onClick={() => {
                        setCustomCoverFile(null);
                        if (customCoverPreview) {
                          URL.revokeObjectURL(customCoverPreview);
                          setCustomCoverPreview('');
                        }
                        setPresetCover(item.url);
                      }}
                      className={`group relative aspect-video rounded-lg overflow-hidden border transition-all cursor-pointer ${
                        selected
                          ? 'ring-2 ring-sky-600 border-sky-600'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <img src={item.url} alt={item.label} className="w-full h-full object-cover" />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-2 text-right">
                        <span className="text-[11px] font-medium text-white">{item.label}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Video Dropzone & Queue */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                ملفات الفيديو (الدروس)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                يدعم صيغ MP4 و WebM و MOV حتى 500 ميجابايت لكل فيديو.
              </p>
            </div>
            {queuedVideos.length > 0 && (
              <span className="text-xs font-medium text-slate-600 tabular-nums">
                {queuedVideos.length} ملفات جاهزة للرفع
              </span>
            )}
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files.length > 0) {
                void appendVideoFiles(e.dataTransfer.files);
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer ${
              isDragging
                ? 'border-sky-600 bg-sky-50'
                : 'border-slate-300 bg-slate-50/70 hover:border-sky-500 hover:bg-slate-50'
            }`}
          >
            <Upload className="w-8 h-8 text-slate-400 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-sm font-medium text-slate-900">
              اسحب ملفات الفيديو وأفلتها هنا، أو انقر لاختيارها من جهازك
            </p>
            <p className="text-xs text-slate-500 mt-1">
              يمكنك تحديد أكثر من فيديو دفعة واحدة لرفعها كسلسلة دروس مرتبة
            </p>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="video/*,.mp4,.webm,.mov,.m4v,.ogg"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  void appendVideoFiles(e.target.files);
                  e.target.value = '';
                }
              }}
              className="hidden"
            />
          </div>

          {queuedVideos.length > 0 && (
            <ul className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
              {queuedVideos.map((item, idx) => (
                <li key={item.id} className="p-4 bg-white space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-2.5 text-xs text-slate-500">
                      <Film className="w-4 h-4 text-sky-600 shrink-0" />
                      <span className="font-mono tabular-nums">
                        #{String(idx + 1).padStart(2, '0')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate max-w-[200px] sm:max-w-xs">{item.file.name}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatFileSize(item.file.size)}
                      </span>
                      {item.durationSec > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatDuration(item.durationSec)}
                          </span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setQueuedVideos((prev) => prev.filter((v) => v.id !== item.id))
                      }
                      aria-label="إزالة الملف"
                      className="p-1 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) =>
                        setQueuedVideos((prev) =>
                          prev.map((v) => (v.id === item.id ? { ...v, title: e.target.value } : v)),
                        )
                      }
                      placeholder="عنوان الدرس"
                      className="px-3 py-2 text-sm border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) =>
                        setQueuedVideos((prev) =>
                          prev.map((v) =>
                            v.id === item.id ? { ...v, description: e.target.value } : v,
                          ),
                        )
                      }
                      placeholder="وصف مختصر للدرس (اختياري)"
                      className="px-3 py-2 text-sm border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Upload Progress Bar & Submit Actions */}
        {uploading && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
            <div className="flex items-center justify-between text-sm font-medium text-slate-900">
              <span>جارٍ رفع الفيديوهات وحفظ البيانات...</span>
              <span className="font-mono tabular-nums">{uploadPct}%</span>
            </div>
            <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-sky-600 transition-all duration-150"
                style={{ width: `${uploadPct}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={uploading}
            onClick={onCancel}
            className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={uploading}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>
              {uploading
                ? 'جارٍ الرفع...'
                : mode === 'new'
                  ? 'حفظ الكورس ورفع الفيديوهات'
                  : 'رفع الدروس إلى الكورس'}
            </span>
          </button>
        </div>
      </form>
    </section>
  );
}
