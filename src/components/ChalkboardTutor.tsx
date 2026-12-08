import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Eraser,
  Mic,
  MicOff,
  Pause,
  PenTool,
  Play,
  RotateCcw,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ChalkColor, ChalkItem, ChalkItemKind, Course, TutorBoardResponse, TutorTurn } from '../types';
import { formatDuration } from '../utils/format';

interface ChalkboardTutorProps {
  courses?: Course[];
  courseContext?: {
    courseTitle: string;
    lessonTitle: string;
    lessonDescription?: string;
    currentTimeSec?: number;
  };
  onBeforeAudioPlay?: () => void;
  compact?: boolean;
}

const CHALK_STYLES: Record<
  ChalkColor,
  { text: string; hex: string; border: string; label: string }
> = {
  white: {
    text: 'text-[#F8FAFC]',
    hex: '#F8FAFC',
    border: 'border-white/25',
    label: 'طباشير أبيض',
  },
  yellow: {
    text: 'text-[#FDE047]',
    hex: '#FDE047',
    border: 'border-yellow-300/35',
    label: 'طباشير أصفر',
  },
  cyan: {
    text: 'text-[#67E8F9]',
    hex: '#67E8F9',
    border: 'border-cyan-300/35',
    label: 'طباشير سماوي',
  },
  rose: {
    text: 'text-[#FDA4AF]',
    hex: '#FDA4AF',
    border: 'border-rose-300/35',
    label: 'طباشير وردي',
  },
  mint: {
    text: 'text-[#86EFAC]',
    hex: '#86EFAC',
    border: 'border-emerald-300/35',
    label: 'طباشير أخضر',
  },
};

const KIND_LABELS: Record<ChalkItemKind, string> = {
  concept: 'مفهوم أساسي',
  step: 'خطوة',
  formula: 'قاعدة / صيغة',
  example: 'مثال تطبيقي',
  tip: 'ملاحظة مهمة',
};

const VOICE_OPTIONS = [
  { id: 'Kore', label: 'صوت معلمة (هادئ)' },
  { id: 'Puck', label: 'صوت معلم (واضح)' },
];

export function ChalkboardTutor({
  courses = [],
  courseContext,
  onBeforeAudioPlay,
  compact = false,
}: ChalkboardTutorProps) {
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState<TutorTurn[]>([]);
  const [activeTurnId, setActiveTurnId] = useState<string | null>(null);

  const [isThinking, setIsThinking] = useState(false);
  const [isSynthesizingVoice, setIsSynthesizingVoice] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Voice playback state
  const [voiceName, setVoiceName] = useState<string>('Kore');
  const [voiceAutoPlay, setVoiceAutoPlay] = useState<boolean>(true);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Microphone recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);

  // Chalkboard progressive writing animation state
  const [revealedChars, setRevealedChars] = useState<number>(0);
  const [isWriting, setIsWriting] = useState<boolean>(false);

  // Freehand chalk sketch mode on the board
  const [drawMode, setDrawMode] = useState<boolean>(false);
  const [activeChalkColor, setActiveChalkColor] = useState<ChalkColor>('yellow');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingStrokeRef = useRef<boolean>(false);

  const activeTurn = useMemo(
    () => turns.find((t) => t.id === activeTurnId) || turns[turns.length - 1] || null,
    [turns, activeTurnId],
  );

  // Resolve effective context (from VideoTheater props or standalone course picker)
  const effectiveContext = useMemo(() => {
    if (courseContext) return courseContext;
    const picked = courses.find((c) => c.id === selectedCourseId);
    if (!picked) return undefined;
    return {
      courseTitle: picked.title,
      lessonTitle: picked.lessons[0]?.title || '',
      lessonDescription: picked.description,
    };
  }, [courseContext, courses, selectedCourseId]);

  const totalBoardChars = useMemo(() => {
    if (!activeTurn) return 0;
    const titleLen = activeTurn.response.boardTitle.length;
    const itemsLen = activeTurn.response.chalkItems.reduce(
      (sum, item) => sum + item.heading.length + item.body.length + 12,
      0,
    );
    return titleLen + itemsLen;
  }, [activeTurn]);

  // Progressive chalk-writing loop
  useEffect(() => {
    if (!activeTurn || !isWriting) return;
    if (revealedChars >= totalBoardChars) {
      setIsWriting(false);
      return;
    }

    const timer = window.setInterval(() => {
      setRevealedChars((prev) => {
        const next = prev + 4;
        if (next >= totalBoardChars) {
          setIsWriting(false);
          return totalBoardChars;
        }
        return next;
      });
    }, 28);

    return () => window.clearInterval(timer);
  }, [activeTurn, isWriting, revealedChars, totalBoardChars]);

  // Cleanup audio and recording on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (recordTimerRef.current) {
        window.clearInterval(recordTimerRef.current);
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  // Sync canvas dimensions cleanly
  const syncCanvasSize = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !canvas.parentElement) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    if (canvas.width !== Math.floor(rect.width) || canvas.height !== Math.floor(rect.height)) {
      const prevData = canvas.toDataURL();
      canvas.width = Math.max(300, Math.floor(rect.width));
      canvas.height = Math.max(240, Math.floor(rect.height));
      if (prevData && prevData !== 'data:,') {
        const img = new Image();
        img.onload = () => {
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0);
        };
        img.src = prevData;
      }
    }
  }, []);

  useEffect(() => {
    syncCanvasSize();
    window.addEventListener('resize', syncCanvasSize);
    return () => window.removeEventListener('resize', syncCanvasSize);
  }, [syncCanvasSize, activeTurnId]);

  const clearChalkCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  };

  const playAudioBase64 = useCallback(
    (base64: string, mimeType = 'audio/wav') => {
      onBeforeAudioPlay?.();
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(`data:${mimeType};base64,${base64}`);
      audioRef.current = audio;
      audio.onplay = () => setIsSpeaking(true);
      audio.onended = () => setIsSpeaking(false);
      audio.onpause = () => setIsSpeaking(false);
      audio.onerror = () => setIsSpeaking(false);
      void audio.play().catch(() => setIsSpeaking(false));
    },
    [onBeforeAudioPlay],
  );

  const toggleAudioPlayback = async () => {
    if (!activeTurn) return;

    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      return;
    }

    if (activeTurn.audioBase64) {
      playAudioBase64(activeTurn.audioBase64, activeTurn.audioMimeType);
      return;
    }

    // Generate TTS on demand if audio wasn't cached yet
    setIsSynthesizingVoice(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/tutor/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: activeTurn.response.spokenExplanation,
          voiceName,
        }),
      });
      const data = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      };
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || 'تعذر توليد الصوت التعليمي');
      }
      setTurns((prev) =>
        prev.map((t) =>
          t.id === activeTurn.id
            ? { ...t, audioBase64: data.audioBase64, audioMimeType: data.mimeType || 'audio/wav' }
            : t,
        ),
      );
      playAudioBase64(data.audioBase64, data.mimeType || 'audio/wav');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تشغيل الصوت');
    } finally {
      setIsSynthesizingVoice(false);
    }
  };

  const askTutor = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || isThinking) return;

    setErrorMsg(null);
    setIsThinking(true);
    if (audioRef.current) {
      audioRef.current.pause();
    }

    const history = turns.slice(-4).flatMap((t) => [
      { role: 'user' as const, text: t.question },
      { role: 'assistant' as const, text: t.response.spokenExplanation },
    ]);

    try {
      const res = await fetch('/api/tutor/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: clean,
          courseContext: effectiveContext,
          history,
        }),
      });

      const data = (await res.json()) as TutorBoardResponse & { error?: string };
      if (!res.ok || !data.boardTitle) {
        throw new Error(data.error || 'تعذر الحصول على رد من المساعد الذكي');
      }

      const newTurn: TutorTurn = {
        id: `turn-${Date.now()}`,
        question: clean,
        courseTitle: effectiveContext?.courseTitle,
        lessonTitle: effectiveContext?.lessonTitle,
        response: {
          boardTitle: data.boardTitle,
          spokenExplanation: data.spokenExplanation,
          chalkItems: data.chalkItems,
        },
        createdAt: new Date().toISOString(),
      };

      clearChalkCanvas();
      setTurns((prev) => [...prev, newTurn]);
      setActiveTurnId(newTurn.id);
      setRevealedChars(0);
      setIsWriting(true);
      setQuestion('');

      if (voiceAutoPlay) {
        setIsSynthesizingVoice(true);
        try {
          const ttsRes = await fetch('/api/tutor/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: data.spokenExplanation,
              voiceName,
            }),
          });
          const ttsData = (await ttsRes.json()) as {
            audioBase64?: string;
            mimeType?: string;
            error?: string;
          };
          if (ttsRes.ok && ttsData.audioBase64) {
            setTurns((prev) =>
              prev.map((t) =>
                t.id === newTurn.id
                  ? {
                      ...t,
                      audioBase64: ttsData.audioBase64,
                      audioMimeType: ttsData.mimeType || 'audio/wav',
                    }
                  : t,
              ),
            );
            playAudioBase64(ttsData.audioBase64, ttsData.mimeType || 'audio/wav');
          }
        } catch {
          // Board explanation still succeeds even if TTS encounters a transient error
        } finally {
          setIsSynthesizingVoice(false);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ أثناء الاتصال بالمساعد الذكي');
    } finally {
      setIsThinking(false);
    }
  };

  const handleToggleRecording = async () => {
    setErrorMsg(null);
    if (isRecording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (recordTimerRef.current) {
        window.clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg('المتصفح لا يدعم تسجيل الصوت، يمكنك كتابة سؤالك مباشرة.');
      return;
    }

    try {
      onBeforeAudioPlay?.();
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        if (blob.size < 200) return;

        setIsTranscribing(true);
        try {
          const form = new FormData();
          form.append('audio', blob, 'question.webm');
          const res = await fetch('/api/tutor/transcribe', {
            method: 'POST',
            body: form,
          });
          const data = (await res.json()) as { text?: string; error?: string };
          if (!res.ok || !data.text) {
            throw new Error(data.error || 'تعذر فهم التسجيل الصوتي');
          }
          setQuestion(data.text);
          await askTutor(data.text);
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : 'تعذر تحويل الصوت إلى نص');
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start();
      setRecordingSec(0);
      setIsRecording(true);
      recordTimerRef.current = window.setInterval(() => {
        setRecordingSec((s) => s + 1);
      }, 1000);
    } catch {
      setErrorMsg('يرجى السماح بالوصول إلى الميكروفون للتحدث مع المساعد الذكي.');
    }
  };

  // Canvas pointer handlers for freehand chalk drawing
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawMode || !canvasRef.current) return;
    isDrawingStrokeRef.current = true;
    canvasRef.current.setPointerCapture(e.pointerId);
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.strokeStyle = CHALK_STYLES[activeChalkColor].hex;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = CHALK_STYLES[activeChalkColor].hex;
    ctx.shadowBlur = 2;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawMode || !isDrawingStrokeRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    isDrawingStrokeRef.current = false;
  };

  // Compute progressive character slices for the active board
  const renderedBoard = useMemo(() => {
    if (!activeTurn) return null;
    let remaining = revealedChars;
    const fullTitle = activeTurn.response.boardTitle;
    const titleSlice = fullTitle.slice(0, Math.max(0, remaining));
    remaining -= fullTitle.length;

    const items = activeTurn.response.chalkItems.map((item) => {
      if (remaining <= 0) {
        return { item, headingSlice: '', bodySlice: '', visible: false, active: false };
      }
      const hSlice = item.heading.slice(0, Math.max(0, remaining));
      remaining -= item.heading.length + 4;
      const bSlice = remaining > 0 ? item.body.slice(0, remaining) : '';
      const stillWritingThis =
        hSlice.length < item.heading.length || bSlice.length < item.body.length;
      remaining -= item.body.length + 8;

      return {
        item,
        headingSlice: hSlice,
        bodySlice: bSlice,
        visible: true,
        active: isWriting && stillWritingThis,
      };
    });

    return { titleSlice, items };
  }, [activeTurn, revealedChars, isWriting]);

  const starterPrompts = effectiveContext?.lessonTitle
    ? [
        `اشرح لي فكرة "${effectiveContext.lessonTitle}" بأسلوب مبسط`,
        'أعطني مثالاً عملياً خطوة بخطوة',
        'ما الأخطاء الشائعة التي يجب تجنبها هنا؟',
      ]
    : [
        'اشرح لي مفهوم الـ HTTP Range في بث الفيديو',
        'كيف نبني نظام تصميم متناسق للواجهات العربية؟',
        'ما الفرق بين الإضاءة الناعمة والحادة في التصوير؟',
      ];

  return (
    <div className={compact ? 'space-y-5' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6'}>
      {/* Header / Context Bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
            المساعد الذكي والسبورة التفاعلية
          </h2>
          <p className="text-sm text-slate-600">
            تحدّث بصوتك أو اكتب ما لم تفهمه، وسيشرحه لك المعلم بالصوت والكتابة بالطباشير الملون.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!courseContext && courses.length > 0 && (
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              aria-label="ربط المساعد بكورس محدد"
              className="px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              <option value="">سؤال عام (بدون ربط بكورس)</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  سياق: {c.title}
                </option>
              ))}
            </select>
          )}

          <select
            value={voiceName}
            onChange={(e) => setVoiceName(e.target.value)}
            aria-label="اختيار صوت المعلم"
            className="px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-600"
          >
            {VOICE_OPTIONS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setVoiceAutoPlay((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              voiceAutoPlay
                ? 'bg-sky-50 border-sky-200 text-sky-800'
                : 'bg-white border-slate-200 text-slate-600'
            }`}
          >
            {voiceAutoPlay ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{voiceAutoPlay ? 'الصوت التلقائي مفعّل' : 'الصوت مكتوم'}</span>
          </button>
        </div>
      </div>

      {/* The Colored Chalkboard */}
      <div className="rounded-xl border-[6px] border-[#5C4332] bg-[#14251E] shadow-sm overflow-hidden">
        {/* Top Chalkboard Controls */}
        <div className="px-4 sm:px-6 py-3 bg-[#0E1B16] border-b border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-200">
          <div className="flex items-center gap-2 text-slate-300">
            {effectiveContext?.courseTitle ? (
              <span>
                الدرس: <strong className="text-yellow-300 font-medium">{effectiveContext.lessonTitle || effectiveContext.courseTitle}</strong>
              </span>
            ) : (
              <span>سبورة الشرح التفاعلية</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeTurn && (
              <>
                <button
                  type="button"
                  onClick={() => void toggleAudioPlayback()}
                  disabled={isSynthesizingVoice}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/15 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isSpeaking ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>
                    {isSynthesizingVoice
                      ? 'جارٍ تحضير الصوت...'
                      : isSpeaking
                        ? 'إيقاف الصوت'
                        : 'استمع للشرح'}
                  </span>
                </button>

                {isWriting ? (
                  <button
                    type="button"
                    onClick={() => {
                      setRevealedChars(totalBoardChars);
                      setIsWriting(false);
                    }}
                    className="px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/15 text-slate-200 transition-colors cursor-pointer"
                  >
                    إظهار الكل
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setRevealedChars(0);
                      setIsWriting(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/15 text-slate-200 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>إعادة الكتابة</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => setDrawMode((d) => !d)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-colors cursor-pointer ${
                drawMode ? 'bg-amber-400 text-slate-900 font-semibold' : 'bg-white/10 hover:bg-white/15 text-slate-200'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>{drawMode ? 'إيقاف الرسم' : 'رسم بالطباشير'}</span>
            </button>

            <button
              type="button"
              onClick={clearChalkCanvas}
              aria-label="مسح الرسم"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/15 text-slate-200 transition-colors cursor-pointer"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>مسح الرسم</span>
            </button>
          </div>
        </div>

        {/* Chalkboard Writing Stage */}
        <div
          className="relative min-h-[320px] sm:min-h-[360px] p-6 sm:p-8"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 25%, rgba(255,255,255,0.045), transparent 55%), radial-gradient(circle at 80% 75%, rgba(255,255,255,0.03), transparent 50%)',
          }}
        >
          {/* Freehand Chalk Overlay Canvas */}
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`absolute inset-0 w-full h-full z-20 touch-none ${
              drawMode ? 'pointer-events-auto cursor-crosshair' : 'pointer-events-none'
            }`}
          />

          <div className="relative z-10 space-y-6">
            {isThinking ? (
              <div className="py-16 text-center space-y-3">
                <p className="font-display text-lg text-[#FDE047]">
                  المعلم يجهّز الشرح ويمسك بالطباشير...
                </p>
                <p className="text-sm text-slate-300">
                  يتم تنظيم النقاط الأساسية على السبورة وتجهيز الشرح الصوتي.
                </p>
              </div>
            ) : !activeTurn || !renderedBoard ? (
              <div className="py-10 space-y-6 text-center max-w-2xl mx-auto">
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#FDE047] tracking-wide">
                  أهلاً بك أمام السبورة
                </h3>
                <p className="text-base text-slate-200 leading-relaxed">
                  اضغط على زر الميكروفون وتحدّث بسؤالك أو اكتبه في الأسفل. سأكتب لك الخطوات والأمثلة على هذا اللوح بالطباشير الملون وأشرحها لك بصوت مسموع.
                </p>

                <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void askTutor(prompt)}
                      className="px-3.5 py-2 text-xs sm:text-sm text-[#67E8F9] border border-cyan-300/30 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Board Title */}
                <div className="border-b border-dashed border-white/20 pb-3 flex items-baseline justify-between gap-4">
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#FDE047] tracking-wide">
                    {renderedBoard.titleSlice}
                    {isWriting && renderedBoard.titleSlice.length < activeTurn.response.boardTitle.length && (
                      <span className="inline-block w-2 h-5 bg-[#FDE047] mr-1 align-middle" />
                    )}
                  </h3>
                  <span className="text-xs text-slate-300 shrink-0">
                    سؤالك: {activeTurn.question}
                  </span>
                </div>

                {/* Colored Chalk Items */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {renderedBoard.items.map((entry, idx) => {
                    if (!entry.visible) return null;
                    const style = CHALK_STYLES[entry.item.color] || CHALK_STYLES.white;
                    const kindLabel = KIND_LABELS[entry.item.kind] || 'نقطة';

                    return (
                      <div
                        key={`${activeTurn.id}-${idx}`}
                        className={`p-4 rounded-lg border ${style.border} bg-white/[0.03] space-y-1.5`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                          <span className="font-mono tabular-nums">
                            {String(idx + 1).padStart(2, '0')} · {kindLabel}
                          </span>
                        </div>
                        <h4 className={`font-display text-base font-semibold ${style.text}`}>
                          {entry.headingSlice}
                        </h4>
                        <p
                          className={`text-sm sm:text-[15px] leading-relaxed ${style.text} opacity-95 ${
                            entry.item.kind === 'formula' ? 'font-mono' : ''
                          }`}
                        >
                          {entry.bodySlice}
                          {entry.active && (
                            <span
                              className="inline-block w-2 h-4 mr-1 align-middle"
                              style={{ backgroundColor: style.hex }}
                            />
                          )}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Chalk Tray & Color Sticks Ledge */}
        <div className="px-5 py-2.5 bg-[#463225] border-t border-[#755742] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-amber-100/80 ml-1">ألوان الطباشير:</span>
            {(Object.keys(CHALK_STYLES) as ChalkColor[]).map((colorKey) => {
              const c = CHALK_STYLES[colorKey];
              const isSelected = activeChalkColor === colorKey;
              return (
                <button
                  key={colorKey}
                  type="button"
                  onClick={() => {
                    setActiveChalkColor(colorKey);
                    setDrawMode(true);
                  }}
                  title={c.label}
                  aria-label={c.label}
                  className={`h-3 w-8 rounded-sm transition-transform cursor-pointer ${
                    isSelected && drawMode ? 'ring-2 ring-white scale-110' : 'opacity-85 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              );
            })}
          </div>
          <span className="text-[11px] text-amber-100/75">
            {drawMode ? 'وضع الرسم مفعّل — اسحب على السبورة للكتابة' : 'انقر على أي لون للرسم اليدوي على السبورة'}
          </span>
        </div>
      </div>

      {/* Spoken Transcript Box */}
      {activeTurn && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-sky-700">نص الشرح الصوتي</span>
            <button
              type="button"
              onClick={() => void toggleAudioPlayback()}
              disabled={isSynthesizingVoice}
              className="text-xs font-medium text-sky-700 hover:text-sky-800 cursor-pointer"
            >
              {isSpeaking ? 'إيقاف القراءة' : 'قراءة بصوت المعلم'}
            </button>
          </div>
          <p className="text-sm sm:text-base text-slate-800 leading-relaxed">
            {activeTurn.response.spokenExplanation}
          </p>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm"
        >
          {errorMsg}
        </div>
      )}

      {/* Voice + Text Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void askTutor(question);
        }}
        className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <button
          type="button"
          onClick={() => void handleToggleRecording()}
          disabled={isThinking || isTranscribing}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isRecording
              ? 'bg-red-600 hover:bg-red-700 text-white'
              : 'bg-slate-900 hover:bg-slate-800 text-white disabled:opacity-50'
          }`}
        >
          {isRecording ? (
            <>
              <MicOff className="w-4 h-4" />
              <span className="font-mono tabular-nums">إيقاف ({formatDuration(recordingSec)})</span>
            </>
          ) : isTranscribing ? (
            <span>جارٍ فهم الصوت...</span>
          ) : (
            <>
              <Mic className="w-4 h-4" />
              <span>تحدث بسؤالك</span>
            </>
          )}
        </button>

        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          disabled={isThinking || isRecording || isTranscribing}
          placeholder="أو اكتب هنا النقطة التي لم تفهمها ليشرحها لك المعلم على السبورة..."
          className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
        />

        <button
          type="submit"
          disabled={isThinking || !question.trim() || isRecording || isTranscribing}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span>{isThinking ? 'جارٍ الشرح...' : 'اشرح على السبورة'}</span>
        </button>
      </form>

      {/* Previous Chalkboard Turns */}
      {turns.length > 1 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            الشروحات السابقة في هذه الجلسة
          </h3>
          <div className="flex flex-wrap gap-2">
            {turns.map((turn, idx) => {
              const selected = turn.id === activeTurn?.id;
              return (
                <button
                  key={turn.id}
                  type="button"
                  onClick={() => {
                    clearChalkCanvas();
                    setActiveTurnId(turn.id);
                    setRevealedChars(0);
                    setIsWriting(true);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-sky-50 border-sky-200 text-sky-800'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {idx + 1}. {turn.response.boardTitle}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
