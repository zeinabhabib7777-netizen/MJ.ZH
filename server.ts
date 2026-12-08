import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { Course, Lesson, LibraryStats, TutorBoardResponse } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// speechMetadata and speechConfig require v1beta
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const uploadAudioMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

const PORT = 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'library.json');
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
const SAMPLES_DIR = path.join(UPLOADS_DIR, 'samples');
const COURSE_VIDEOS_DIR = path.join(UPLOADS_DIR, 'courses');
const COVERS_DIR = path.join(UPLOADS_DIR, 'covers');

for (const dir of [DATA_DIR, UPLOADS_DIR, SAMPLES_DIR, COURSE_VIDEOS_DIR, COVERS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

interface LibraryStore {
  courses: Course[];
}

function getFileSize(filePath: string): number {
  try {
    return fs.statSync(filePath).size;
  } catch {
    return 0;
  }
}

function createInitialLibrary(): LibraryStore {
  const now = new Date().toISOString();
  const courses: Course[] = [
    {
      id: 'course-ui-architecture',
      title: 'هندسة واجهات المستخدم ونظم التصميم الحديثة',
      instructor: 'م. سارة المنصور',
      category: 'التصميم والإبداع',
      level: 'متوسط',
      description:
        'منهج تطبيقي يغطي بناء أنظمة التصميم القابلة للتوسع، الشبكات البصرية، والتسلسل الطباعي الاحترافي للمنتجات الرقمية العربية.',
      coverUrl: '/src/assets/images/course_ui_architecture_1796538007903.jpg',
      createdAt: now,
      updatedAt: now,
      lessons: [
        {
          id: 'lesson-ui-1',
          title: 'مبادئ الشبكة البصرية والتباين الطباعي',
          description: 'تأسيس إيقاع بصري منضبط باستخدام مقياس 8 نقاط وضبط التباين اللوني للواجهات.',
          videoUrl: '/api/videos/samples/ui_lesson_1.mp4',
          filename: 'ui_lesson_1.mp4',
          fileSizeBytes: getFileSize(path.join(SAMPLES_DIR, 'ui_lesson_1.mp4')),
          mimeType: 'video/mp4',
          durationSec: 14,
          order: 1,
          completed: true,
          lastPositionSec: 14,
          lastWatchedAt: now,
          uploadedAt: now,
          isSample: true,
          notes: [
            {
              id: 'note-ui-1',
              timestampSec: 5,
              text: 'الالتزام بتوزيع الألوان 60-30-10 يمنع تشتيت المستخدم في اللوحات المعقدة.',
              createdAt: now,
            },
          ],
        },
        {
          id: 'lesson-ui-2',
          title: 'توحيد المكونات وبناء مكتبة التوكنز',
          description: 'تحويل القرارات البصرية إلى متغيرات تصميم متماسكة تدعم الاتجاهين RTL و LTR.',
          videoUrl: '/api/videos/samples/ui_lesson_2.mp4',
          filename: 'ui_lesson_2.mp4',
          fileSizeBytes: getFileSize(path.join(SAMPLES_DIR, 'ui_lesson_2.mp4')),
          mimeType: 'video/mp4',
          durationSec: 11,
          order: 2,
          completed: false,
          lastPositionSec: 4,
          lastWatchedAt: now,
          uploadedAt: now,
          isSample: true,
          notes: [],
        },
      ],
    },
    {
      id: 'course-fullstack-eng',
      title: 'تطوير تطبيقات الويب المتكاملة باستخدام TypeScript',
      instructor: 'م. طارق العتيبي',
      category: 'التطوير والبرمجة',
      level: 'متقدم',
      description:
        'بناء واجهات برمجية عالية الاعتمادية، إدارة تدفق الملفات والفيديو عبر بروتوكول Range، وهيكلة الواجهات التفاعلية بـ React.',
      coverUrl: '/src/assets/images/course_fullstack_eng_1796538007678.jpg',
      createdAt: now,
      updatedAt: now,
      lessons: [
        {
          id: 'lesson-eng-1',
          title: 'بنية الخادم وبث الوسائط عبر HTTP 206',
          description: 'شرح عملي لآلية تقطيع ملفات الفيديو وتمكين التنقل الفوري داخل المشغّل.',
          videoUrl: '/api/videos/samples/eng_lesson_1.mp4',
          filename: 'eng_lesson_1.mp4',
          fileSizeBytes: getFileSize(path.join(SAMPLES_DIR, 'eng_lesson_1.mp4')),
          mimeType: 'video/mp4',
          durationSec: 16,
          order: 1,
          completed: false,
          lastPositionSec: 0,
          lastWatchedAt: null,
          uploadedAt: now,
          isSample: true,
          notes: [],
        },
        {
          id: 'lesson-eng-2',
          title: 'إدارة حالة التطبيق وحفظ التقدّم لحظياً',
          description: 'مزامنة موضع التشغيل والملاحظات الزمنية بين المتصفح وقاعدة البيانات.',
          videoUrl: '/api/videos/samples/eng_lesson_2.mp4',
          filename: 'eng_lesson_2.mp4',
          fileSizeBytes: getFileSize(path.join(SAMPLES_DIR, 'eng_lesson_2.mp4')),
          mimeType: 'video/mp4',
          durationSec: 13,
          order: 2,
          completed: false,
          lastPositionSec: 0,
          lastWatchedAt: null,
          uploadedAt: now,
          isSample: true,
          notes: [],
        },
      ],
    },
    {
      id: 'course-video-production',
      title: 'أساسيات التصوير السينمائي وتصحيح الألوان',
      instructor: 'أ. ريم الدوسري',
      category: 'إنتاج الفيديو',
      level: 'مبتدئ',
      description:
        'مدخل عملي لإضاءة الاستوديو، قراءة مخططات الموجة اللونية، وضبط التوازن اللوني لإنتاج محتوى تعليمي احترافي.',
      coverUrl: '/src/assets/images/course_video_production_1796538008699.jpg',
      createdAt: now,
      updatedAt: now,
      lessons: [
        {
          id: 'lesson-vid-1',
          title: 'ضبط الإضاءة الرئيسية والعدسات الأولية',
          description: 'اختيار البعد البؤري المناسب وتوزيع الإضاءة الناعمة داخل الاستوديو.',
          videoUrl: '/api/videos/samples/video_lesson_1.mp4',
          filename: 'video_lesson_1.mp4',
          fileSizeBytes: getFileSize(path.join(SAMPLES_DIR, 'video_lesson_1.mp4')),
          mimeType: 'video/mp4',
          durationSec: 15,
          order: 1,
          completed: false,
          lastPositionSec: 0,
          lastWatchedAt: null,
          uploadedAt: now,
          isSample: true,
          notes: [],
        },
        {
          id: 'lesson-vid-2',
          title: 'قراءة الـ Waveform والـ RGB Parade',
          description: 'التحكم الدقيق في الإضاءة والظلال قبل تطبيق الدرجات اللونية النهائية.',
          videoUrl: '/api/videos/samples/video_lesson_2.mp4',
          filename: 'video_lesson_2.mp4',
          fileSizeBytes: getFileSize(path.join(SAMPLES_DIR, 'video_lesson_2.mp4')),
          mimeType: 'video/mp4',
          durationSec: 12,
          order: 2,
          completed: false,
          lastPositionSec: 0,
          lastWatchedAt: null,
          uploadedAt: now,
          isSample: true,
          notes: [],
        },
      ],
    },
    {
      id: 'course-product-strategy',
      title: 'إدارة المنتجات الرقمية وصياغة خارطة الطريق',
      instructor: 'د. خالد الغامدي',
      category: 'الأعمال والإدارة',
      level: 'متوسط',
      description:
        'منهجية عملية لتحويل احتياجات المستخدمين إلى ميزات قابلة للقياس وبناء خطط إطلاق متوازنة لفرق المنتجات.',
      coverUrl: '/src/assets/images/course_product_strategy_1796538007842.jpg',
      createdAt: now,
      updatedAt: now,
      lessons: [
        {
          id: 'lesson-str-1',
          title: 'تحديد فرضيات القيمة وبحث المستخدمين',
          description: 'كيفية صياغة أسئلة المقابلات وتحليل إشارات الاستخدام الحقيقية.',
          videoUrl: '/api/videos/samples/strategy_lesson_1.mp4',
          filename: 'strategy_lesson_1.mp4',
          fileSizeBytes: getFileSize(path.join(SAMPLES_DIR, 'strategy_lesson_1.mp4')),
          mimeType: 'video/mp4',
          durationSec: 12,
          order: 1,
          completed: false,
          lastPositionSec: 0,
          lastWatchedAt: null,
          uploadedAt: now,
          isSample: true,
          notes: [],
        },
        {
          id: 'lesson-str-2',
          title: 'ترتيب الأولويات وقياس الأثر الفعلي',
          description: 'مقارنة أطر التقييم واتخاذ قرارات الإطلاق استناداً إلى مؤشرات واضحة.',
          videoUrl: '/api/videos/samples/strategy_lesson_2.mp4',
          filename: 'strategy_lesson_2.mp4',
          fileSizeBytes: getFileSize(path.join(SAMPLES_DIR, 'strategy_lesson_2.mp4')),
          mimeType: 'video/mp4',
          durationSec: 10,
          order: 2,
          completed: false,
          lastPositionSec: 0,
          lastWatchedAt: null,
          uploadedAt: now,
          isSample: true,
          notes: [],
        },
      ],
    },
  ];
  return { courses };
}

function readLibrary(): LibraryStore {
  if (!fs.existsSync(DATA_FILE)) {
    const initial = createInitialLibrary();
    writeLibrary(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as LibraryStore;
    if (!Array.isArray(parsed.courses)) {
      throw new Error('Invalid store format');
    }
    return parsed;
  } catch {
    const fallback = createInitialLibrary();
    writeLibrary(fallback);
    return fallback;
  }
}

function writeLibrary(store: LibraryStore): void {
  fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf-8');
}

const MIME_MAP: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.ogg': 'video/ogg',
  '.ogv': 'video/ogg',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

function getMimeType(filename: string, fallback = 'application/octet-stream'): string {
  const ext = path.extname(filename).toLowerCase();
  return MIME_MAP[ext] ?? fallback;
}

const videoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, COURSE_VIDEOS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.mp4';
    const safeExt = ['.mp4', '.webm', '.mov', '.m4v', '.ogg', '.ogv'].includes(ext) ? ext : '.mp4';
    cb(null, `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${safeExt}`);
  },
});

const uploadVideos = multer({
  storage: videoStorage,
  limits: { fileSize: 500 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const isVideoMime = file.mimetype.startsWith('video/');
    const isAllowedExt = ['.mp4', '.webm', '.mov', '.m4v', '.ogg', '.ogv'].includes(ext);
    if (isVideoMime || isAllowedExt) {
      cb(null, true);
    } else {
      cb(new Error('صيغة الملف غير مدعومة. يرجى رفع ملف فيديو بصيغة MP4 أو WebM أو MOV.'));
    }
  },
});

const coverStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, COVERS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.jpg';
    cb(null, `cover-${Date.now()}-${crypto.randomUUID().slice(0, 6)}${safeExt}`);
  },
});

const uploadCover = multer({
  storage: coverStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('يرجى رفع صورة صالحة لغلاف الكورس.'));
    }
  },
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Ensure initial library exists on boot
  readLibrary();

  // Stream video files with HTTP 206 Range support
  app.get('/api/videos/:bucket/:filename', (req, res) => {
    const bucket = req.params.bucket;
    const filename = path.basename(req.params.filename);

    if (bucket !== 'samples' && bucket !== 'courses') {
      res.status(404).json({ error: 'المسار غير موجود' });
      return;
    }

    const baseDir = bucket === 'samples' ? SAMPLES_DIR : COURSE_VIDEOS_DIR;
    const filePath = path.resolve(baseDir, filename);

    if (!filePath.startsWith(baseDir + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'ملف الفيديو غير موجود' });
      return;
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const mimeType = getMimeType(filename, 'video/mp4');
    const range = req.headers.range;

    if (range) {
      const match = /bytes=(\d+)-(\d*)/.exec(range);
      if (!match) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }
      const start = Number.parseInt(match[1], 10);
      const end = match[2] ? Math.min(Number.parseInt(match[2], 10), fileSize - 1) : fileSize - 1;

      if (start >= fileSize || end < start) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }

      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': mimeType,
        'Cache-Control': 'public, max-age=86400',
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': mimeType,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=86400',
      });
      fs.createReadStream(filePath).pipe(res);
    }
  });

  // Serve uploaded course covers
  app.get('/api/covers/:filename', (req, res) => {
    const filename = path.basename(req.params.filename);
    const filePath = path.resolve(COVERS_DIR, filename);
    if (!filePath.startsWith(COVERS_DIR + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'الصورة غير موجودة' });
      return;
    }
    res.setHeader('Content-Type', getMimeType(filename, 'image/jpeg'));
    fs.createReadStream(filePath).pipe(res);
  });

  // Get all courses
  app.get('/api/courses', (_req, res) => {
    const store = readLibrary();
    res.json({ courses: store.courses });
  });

  // Get aggregate library stats
  app.get('/api/library/stats', (_req, res) => {
    const store = readLibrary();
    let totalLessons = 0;
    let completedLessons = 0;
    let totalDurationSec = 0;
    let totalStorageBytes = 0;

    for (const course of store.courses) {
      for (const lesson of course.lessons) {
        totalLessons += 1;
        if (lesson.completed) completedLessons += 1;
        totalDurationSec += lesson.durationSec || 0;
        totalStorageBytes += lesson.fileSizeBytes || 0;
      }
    }

    const stats: LibraryStats = {
      totalCourses: store.courses.length,
      totalLessons,
      completedLessons,
      totalDurationSec,
      totalStorageBytes,
    };
    res.json(stats);
  });

  // Create a new course (supports optional cover upload)
  app.post('/api/courses', uploadCover.single('cover'), (req, res) => {
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const instructor = typeof req.body.instructor === 'string' ? req.body.instructor.trim() : '';
    const category = typeof req.body.category === 'string' ? req.body.category.trim() : 'التطوير والبرمجة';
    const level = typeof req.body.level === 'string' ? req.body.level.trim() : 'مبتدئ';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    const presetCover = typeof req.body.presetCover === 'string' ? req.body.presetCover.trim() : '';

    if (!title) {
      res.status(400).json({ error: 'يرجى إدخال عنوان الكورس' });
      return;
    }

    const coverUrl = req.file
      ? `/api/covers/${req.file.filename}`
      : presetCover || '/src/assets/images/course_ui_architecture_1796538007903.jpg';

    const now = new Date().toISOString();
    const newCourse: Course = {
      id: `course-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
      title,
      instructor: instructor || 'مدرب مستقل',
      category: category || 'عام',
      level: level || 'مبتدئ',
      description: description || 'كورس تعليمي مرفوع محلياً.',
      coverUrl,
      createdAt: now,
      updatedAt: now,
      lessons: [],
    };

    const store = readLibrary();
    store.courses.unshift(newCourse);
    writeLibrary(store);

    res.status(201).json({ course: newCourse });
  });

  // Delete a course and its uploaded non-sample video files
  app.delete('/api/courses/:courseId', (req, res) => {
    const { courseId } = req.params;
    const store = readLibrary();
    const index = store.courses.findIndex((c) => c.id === courseId);
    if (index === -1) {
      res.status(404).json({ error: 'الكورس غير موجود' });
      return;
    }

    const [removed] = store.courses.splice(index, 1);
    for (const lesson of removed.lessons) {
      if (!lesson.isSample && lesson.videoUrl.startsWith('/api/videos/courses/')) {
        const fp = path.join(COURSE_VIDEOS_DIR, path.basename(lesson.filename));
        if (fs.existsSync(fp)) {
          try {
            fs.unlinkSync(fp);
          } catch {
            // ignore cleanup errors
          }
        }
      }
    }
    if (removed.coverUrl.startsWith('/api/covers/')) {
      const coverPath = path.join(COVERS_DIR, path.basename(removed.coverUrl));
      if (fs.existsSync(coverPath)) {
        try {
          fs.unlinkSync(coverPath);
        } catch {
          // ignore
        }
      }
    }

    writeLibrary(store);
    res.json({ deletedId: courseId });
  });

  // Upload one or more video lessons to a course
  app.post('/api/courses/:courseId/lessons', uploadVideos.array('videos', 12), (req, res) => {
    const { courseId } = req.params;
    const store = readLibrary();
    const course = store.courses.find((c) => c.id === courseId);
    if (!course) {
      res.status(404).json({ error: 'الكورس غير موجود' });
      return;
    }

    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length === 0) {
      res.status(400).json({ error: 'يرجى اختيار ملف فيديو واحد على الأقل للرفع' });
      return;
    }

    let metadataList: Array<{ title?: string; description?: string; durationSec?: number }> = [];
    if (typeof req.body.metadata === 'string') {
      try {
        const parsed = JSON.parse(req.body.metadata);
        if (Array.isArray(parsed)) {
          metadataList = parsed;
        }
      } catch {
        metadataList = [];
      }
    }

    const now = new Date().toISOString();
    const startingOrder = course.lessons.length + 1;

    const addedLessons: Lesson[] = files.map((file, idx) => {
      const meta = metadataList[idx] || {};
      const originalBase = path.basename(file.originalname, path.extname(file.originalname));
      const cleanTitle =
        typeof meta.title === 'string' && meta.title.trim()
          ? meta.title.trim()
          : originalBase.replace(/[_-]+/g, ' ').trim() || `الدرس ${startingOrder + idx}`;
      const cleanDesc =
        typeof meta.description === 'string' && meta.description.trim()
          ? meta.description.trim()
          : 'فيديو تعليمي مرفوع إلى مكتبة الكورس.';
      const durationSec =
        typeof meta.durationSec === 'number' && Number.isFinite(meta.durationSec) && meta.durationSec > 0
          ? Math.round(meta.durationSec)
          : 0;

      return {
        id: `lesson-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
        title: cleanTitle,
        description: cleanDesc,
        videoUrl: `/api/videos/courses/${file.filename}`,
        filename: file.filename,
        fileSizeBytes: file.size,
        mimeType: file.mimetype || getMimeType(file.filename, 'video/mp4'),
        durationSec,
        order: startingOrder + idx,
        completed: false,
        lastPositionSec: 0,
        lastWatchedAt: null,
        uploadedAt: now,
        isSample: false,
        notes: [],
      };
    });

    course.lessons.push(...addedLessons);
    course.updatedAt = now;
    writeLibrary(store);

    res.status(201).json({ lessons: addedLessons, course });
  });

  // Delete a specific lesson
  app.delete('/api/courses/:courseId/lessons/:lessonId', (req, res) => {
    const { courseId, lessonId } = req.params;
    const store = readLibrary();
    const course = store.courses.find((c) => c.id === courseId);
    if (!course) {
      res.status(404).json({ error: 'الكورس غير موجود' });
      return;
    }

    const idx = course.lessons.findIndex((l) => l.id === lessonId);
    if (idx === -1) {
      res.status(404).json({ error: 'الدرس غير موجود' });
      return;
    }

    const [removed] = course.lessons.splice(idx, 1);
    if (!removed.isSample && removed.videoUrl.startsWith('/api/videos/courses/')) {
      const fp = path.join(COURSE_VIDEOS_DIR, path.basename(removed.filename));
      if (fs.existsSync(fp)) {
        try {
          fs.unlinkSync(fp);
        } catch {
          // ignore
        }
      }
    }

    course.lessons.forEach((l, i) => {
      l.order = i + 1;
    });
    course.updatedAt = new Date().toISOString();
    writeLibrary(store);

    res.json({ course });
  });

  // Update lesson progress, duration calibration, or add timestamped note
  app.patch('/api/courses/:courseId/lessons/:lessonId/progress', (req, res) => {
    const { courseId, lessonId } = req.params;
    const store = readLibrary();
    const course = store.courses.find((c) => c.id === courseId);
    if (!course) {
      res.status(404).json({ error: 'الكورس غير موجود' });
      return;
    }
    const lesson = course.lessons.find((l) => l.id === lessonId);
    if (!lesson) {
      res.status(404).json({ error: 'الدرس غير موجود' });
      return;
    }

    const { completed, lastPositionSec, durationSec, newNote } = req.body as {
      completed?: boolean;
      lastPositionSec?: number;
      durationSec?: number;
      newNote?: { timestampSec: number; text: string };
    };

    if (typeof completed === 'boolean') {
      lesson.completed = completed;
    }
    if (typeof lastPositionSec === 'number' && Number.isFinite(lastPositionSec) && lastPositionSec >= 0) {
      lesson.lastPositionSec = Math.floor(lastPositionSec);
      lesson.lastWatchedAt = new Date().toISOString();
    }
    if (typeof durationSec === 'number' && Number.isFinite(durationSec) && durationSec > 0) {
      lesson.durationSec = Math.round(durationSec);
    }
    if (newNote && typeof newNote.text === 'string' && newNote.text.trim()) {
      lesson.notes.push({
        id: `note-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`,
        timestampSec: Math.max(0, Math.floor(newNote.timestampSec || 0)),
        text: newNote.text.trim(),
        createdAt: new Date().toISOString(),
      });
      lesson.notes.sort((a, b) => a.timestampSec - b.timestampSec);
    }

    writeLibrary(store);
    res.json({ lesson, course });
  });

  // Delete a note from a lesson
  app.delete('/api/courses/:courseId/lessons/:lessonId/notes/:noteId', (req, res) => {
    const { courseId, lessonId, noteId } = req.params;
    const store = readLibrary();
    const course = store.courses.find((c) => c.id === courseId);
    const lesson = course?.lessons.find((l) => l.id === lessonId);
    if (!course || !lesson) {
      res.status(404).json({ error: 'الدرس غير موجود' });
      return;
    }
    lesson.notes = lesson.notes.filter((n) => n.id !== noteId);
    writeLibrary(store);
    res.json({ lesson, course });
  });

  // AI Chalkboard Tutor: Explain concept with structured colored chalk items + spoken script
  app.post('/api/tutor/explain', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'مفتاح خدمة الذكاء الاصطناعي غير مضبوط على الخادم.' });
      return;
    }

    const { question, courseContext, history } = req.body as {
      question?: string;
      courseContext?: {
        courseTitle?: string;
        lessonTitle?: string;
        lessonDescription?: string;
        currentTimeSec?: number;
      };
      history?: Array<{ role: 'user' | 'assistant'; text: string }>;
    };

    const cleanQuestion = typeof question === 'string' ? question.trim() : '';
    if (!cleanQuestion) {
      res.status(400).json({ error: 'يرجى كتابة أو تسجيل سؤالك للمساعد الذكي.' });
      return;
    }

    const contextBlock = courseContext?.courseTitle
      ? `سياق الدرس الحالي الذي يشاهده الطالب:
- الكورس: ${courseContext.courseTitle}
- الدرس: ${courseContext.lessonTitle || 'غير محدد'}
- وصف الدرس: ${courseContext.lessonDescription || 'لا يوجد'}
- التوقيت الحالي في الفيديو: ${Math.floor(courseContext.currentTimeSec || 0)} ثانية`
      : 'سؤال تعليمي عام خارج سياق درس محدد.';

    const recentHistory = Array.isArray(history)
      ? history
          .slice(-6)
          .map((h) => `${h.role === 'user' ? 'الطالب' : 'المعلم'}: ${h.text}`)
          .join('\n')
      : '';

    const prompt = `${contextBlock}

${recentHistory ? `المحادثة السابقة:\n${recentHistory}\n` : ''}
سؤال الطالب الآن:
"${cleanQuestion}"

اشرح له الفكرة بأسلوب معلم ودود وواضح يكتب على سبورة خضراء باستخدام الطباشير الملون ويشرح بصوت مسموع.`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: `أنت معلم خبير وودود يشرح للطلاب باللغة العربية الواضحة والسلسة على سبورة تقليدية باستخدام الطباشير الملون.
مهمتك:
1. قدّم شرحاً صوتياً طبيعياً (spokenExplanation) من 3 إلى 5 جمل قصيرة وواضحة تخلو من الرموز البرمجية أو تنسيق Markdown لأنها ستُقرأ بصوت مسموع.
2. نظّم ما يُكتب على السبورة (chalkItems) في 3 إلى 5 نقاط مركزة وقصيرة كأنك تكتبها بيدك على اللوح:
   - استخدم اللون 'yellow' للعناوين والأفكار المحورية.
   - استخدم اللون 'white' للتعريفات والشرح الأساسي.
   - استخدم اللون 'cyan' للخطوات المتسلسلة أو المعادلات/الأكواد المختصرة.
   - استخدم اللون 'mint' للأمثلة التطبيقية والنصائح العملية.
   - استخدم اللون 'rose' للتنبيهات والأخطاء الشائعة.
3. اجعل كل سطر على السبورة مختصراً وواضحاً سهل القراءة السريعة.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              boardTitle: {
                type: Type.STRING,
                description: 'عنوان مختصر يُكتب أعلى السبورة.',
              },
              spokenExplanation: {
                type: Type.STRING,
                description: 'الشرح الصوتي الودود الذي سيُقرأ للطالب دون رموز أو علامات ماركداون.',
              },
              chalkItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    color: {
                      type: Type.STRING,
                      description: 'أحد الألوان: white, yellow, cyan, rose, mint',
                    },
                    kind: {
                      type: Type.STRING,
                      description: 'نوع الفقرة: concept, step, formula, example, tip',
                    },
                    heading: {
                      type: Type.STRING,
                      description: 'عنوان فرعي قصير للسطر على السبورة.',
                    },
                    body: {
                      type: Type.STRING,
                      description: 'المحتوى المكتوب على السبورة بخط الطباشير.',
                    },
                  },
                  required: ['color', 'kind', 'heading', 'body'],
                },
              },
            },
            required: ['boardTitle', 'spokenExplanation', 'chalkItems'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as TutorBoardResponse;
      if (!parsed.boardTitle || !parsed.spokenExplanation || !Array.isArray(parsed.chalkItems)) {
        throw new Error('استجابة غير مكتملة من المساعد الذكي.');
      }
      res.json(parsed);
    } catch (err) {
      console.error('Tutor explain error:', err);
      const message = err instanceof Error ? err.message : 'تعذر الحصول على شرح من المساعد الذكي.';
      res.status(502).json({ error: message });
    }
  });

  // AI Chalkboard Tutor: Text-to-Speech using Gemini 3.8 Flash Lite TTS
  app.post('/api/tutor/tts', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'مفتاح خدمة الذكاء الاصطناعي غير مضبوط على الخادم.' });
      return;
    }

    const { text, voiceName } = req.body as { text?: string; voiceName?: string };
    const cleanText = typeof text === 'string' ? text.trim() : '';
    if (!cleanText) {
      res.status(400).json({ error: 'لا يوجد نص لتحويله إلى صوت.' });
      return;
    }

    const allowedVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
    const selectedVoice = voiceName && allowedVoices.includes(voiceName) ? voiceName : 'Kore';

    try {
      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanText,
                speechMetadata: {
                  style: 'Warm, patient, clear Arabic teacher explaining smoothly on a classroom chalkboard',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: selectedVoice },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        throw new Error('لم يتم توليد ملف الصوت.');
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
      });
    } catch (err) {
      console.error('Tutor TTS error:', err);
      const message = err instanceof Error ? err.message : 'تعذر توليد الصوت التعليمي.';
      res.status(502).json({ error: message });
    }
  });

  // AI Chalkboard Tutor: Transcribe spoken student question via Gemini 3.5 Transcribe
  app.post('/api/tutor/transcribe', uploadAudioMemory.single('audio'), async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'مفتاح خدمة الذكاء الاصطناعي غير مضبوط على الخادم.' });
      return;
    }

    if (!req.file || !req.file.buffer || req.file.buffer.length === 0) {
      res.status(400).json({ error: 'لم يتم استلام أي تسجيل صوتي.' });
      return;
    }

    try {
      const mimeType = (req.file.mimetype || 'audio/webm').split(';')[0];
      const base64Audio = req.file.buffer.toString('base64');

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Audio,
              },
            },
            {
              text: 'Transcribe this spoken question accurately in the language spoken (Arabic or English). Output only the transcribed text with no commentary.',
            },
          ],
        },
      });

      const transcript = (response.text ?? '').trim();
      if (!transcript) {
        res.status(422).json({ error: 'لم أتمكن من تمييز الكلام بوضوح، يرجى المحاولة مجدداً.' });
        return;
      }

      res.json({ text: transcript });
    } catch (err) {
      console.error('Tutor transcribe error:', err);
      const message = err instanceof Error ? err.message : 'تعذر تحويل الصوت إلى نص.';
      res.status(502).json({ error: message });
    }
  });

  // Multer error handler
  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({ error: `خطأ أثناء رفع الملف: ${err.message}` });
      return;
    }
    if (err instanceof Error) {
      res.status(400).json({ error: err.message });
      return;
    }
    next(err);
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
