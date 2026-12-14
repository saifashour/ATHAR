import {AudioLines, FileText, Headphones, Mic, Search, Sparkles} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import type { I18nDict } from '../i18n.ts';
import { atharApi } from '../services/api.ts';
import type { Experience, GapReport, Lang, RecordedClip, UploadedAudio } from '../types.ts';
import { formatTimer } from '../utils/atharLogic.ts';

interface FieldInterviewStudioProps {
  visible?:boolean;
  lang: Lang;
  t: I18nDict;
  authToken: string;
  onApproveExperience: (exp: Experience) => Promise<void>;
  onToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      resolve(result.split(',')[1] || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function FieldInterviewStudio({
  visible=true,
  lang,
  t,
  authToken,
  onApproveExperience,
  onToast,
}: FieldInterviewStudioProps) {
  const isAr = lang === 'ar';

  // Metadata
  const [metaName, setMetaName] = useState('');
  const [metaField, setMetaField] = useState('');
  const [metaLocation, setMetaLocation] = useState('');
  const [metaPrivacy, setMetaPrivacy] = useState(true);

  // Input methods
  const [inputMethod, setInputMethod] = useState<'record' | 'upload' | 'text'>('record');
  const [recordedClips, setRecordedClips] = useState<RecordedClip[]>([]);
  const [uploadedAudio, setUploadedAudio] = useState<UploadedAudio | null>(null);
  const [interviewText, setInterviewText] = useState('');
  const [followUpNotes, setFollowUpNotes] = useState('');

  // Recorder state
  const [recState, setRecState] = useState<'idle' | 'recording' | 'paused'>('idle');
  const [recSeconds, setRecSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<number | null>(null);
  const recSecondsRef = useRef<number>(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const visualizerRafRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);
  const textFileInputRef = useRef<HTMLInputElement | null>(null);

  // AI Processing states
  const [detectingGaps, setDetectingGaps] = useState(false);
  const [gapError, setGapError] = useState<string | null>(null);
  const [gapReport, setGapReport] = useState<GapReport | null>(null);
  const [checkedQuestions, setCheckedQuestions] = useState<Record<number, boolean>>({});

  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [draftExperience, setDraftExperience] = useState<Experience | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editTranscript, setEditTranscript] = useState('');
  const [editContext, setEditContext] = useState('');
  const [editRules, setEditRules] = useState('');
  const [approving, setApproving] = useState(false);

  // A reset or logout must also invalidate in-flight media reads.
  const captureId=useRef(0);
  const urls=useRef(new Set<string>());
  const discardMedia=()=>{
    captureId.current++;
    urls.current.forEach(url=>URL.revokeObjectURL(url));urls.current.clear();
  };
  const cleanupHardware = () => {
    if (recTimerRef.current !== null) {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (visualizerRafRef.current !== null) {
      cancelAnimationFrame(visualizerRafRef.current);
      visualizerRafRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        void audioCtxRef.current.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
      mediaStreamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      discardMedia();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      cleanupHardware();
    };
  }, []);

  const onScreen=useRef(visible);
  useEffect(()=>{
    onScreen.current=visible&&inputMethod==='record';
    if (!visible && mediaRecorderRef.current && mediaRecorderRef.current.state!=='inactive') {
      mediaRecorderRef.current.stop();
      cleanupHardware();
    }
    return ()=>{onScreen.current=false;};
  },[visible,inputMethod]);

  const startVisualizer = (stream: MediaStream) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = canvas.clientWidth || 320;
    canvas.height = canvas.clientHeight || 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const audioCtx = new AudioCtx();
    audioCtxRef.current = audioCtx;
    const source = audioCtx.createMediaStreamSource(stream);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 64;
    source.connect(analyser);

    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    const draw = () => {
      visualizerRafRef.current = requestAnimationFrame(draw);
      analyser.getByteFrequencyData(dataArray);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const barWidth = (canvas.width / dataArray.length) * 0.7;
      let x = 4;
      for (let i = 0; i < dataArray.length; i++) {
        const barHeight = Math.max(4, (dataArray[i] / 255) * (canvas.height - 10));
        ctx.fillStyle = i % 3 === 0 ? '#9c5816' : '#056654';
        ctx.fillRect(x, (canvas.height - barHeight) / 2, barWidth, barHeight);
        x += barWidth + 4;
      }
    };
    draw();
  };

  const handleStartRecording = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      onToast(
        isAr
          ? 'التسجيل الصوتي المباشر غير مدعوم في هذا المتصفح.'
          : 'Direct audio recording is not supported in this browser.',
        'error'
      );
      return;
    }

    try {
      const current=captureId.current;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if(!onScreen.current || current!==captureId.current||mediaStreamRef.current){stream.getTracks().forEach(t=>t.stop());return;}
      mediaStreamRef.current = stream;
      recChunksRef.current = [];
      recSecondsRef.current = 0;
      setRecSeconds(0);

      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const mr = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = mr;

      mr.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) recChunksRef.current.push(e.data);
      };

      mr.onstop = async () => {
        if(current!==captureId.current)return;
        const finalMime = mr.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(recChunksRef.current, { type: finalMime });
        const base64 = await blobToBase64(blob);
        if(current!==captureId.current)return;
        const url=URL.createObjectURL(blob);urls.current.add(url);
        const durationLabel = formatTimer(recSecondsRef.current);

        setRecordedClips((prev) => [
          ...prev,
          { id: `clip_${Date.now()}`, url, mimeType: finalMime, base64, durationLabel },
        ]);
        cleanupHardware();
        setRecState('idle');
        onToast(isAr ? 'تم حفظ المقطع الصوتي بنجاح!' : 'Audio clip saved!', 'success');
      };

      mr.start(250);
      setRecState('recording');
      startVisualizer(stream);

      recTimerRef.current = window.setInterval(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          recSecondsRef.current += 1;
          setRecSeconds(recSecondsRef.current);
        }
      }, 1000);
    } catch {
      cleanupHardware();setRecState('idle');
      onToast(
        isAr
          ? 'يرجى السماح بصلاحية الميكروفون لبدء التسجيل.'
          : 'Please allow microphone access to record.',
        'error'
      );
    }
  };

  const handleTogglePause = () => {
    const mr = mediaRecorderRef.current;
    if (!mr) return;
    if (mr.state === 'recording') {
      mr.pause();
      setRecState('paused');
    } else if (mr.state === 'paused') {
      mr.resume();
      setRecState('recording');
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (recTimerRef.current !== null) {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
  };

  const handleAudioFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 18 * 1024 * 1024) {
      onToast(isAr ? 'حجم الملف كبير جداً (الحد الأقصى 18MB).' : 'File too large (max 18MB).', 'warning');
      return;
    }
    const current=captureId.current;
    const base64 = await blobToBase64(file);
    if(current!==captureId.current)return;
    const url=URL.createObjectURL(file);urls.current.add(url);
    setUploadedAudio({ name: file.name, url, mimeType: file.type || 'audio/mpeg', base64 });
    onToast(isAr ? 'تم رفع التسجيل الصوتي بنجاح' : 'Audio file ready for analysis', 'success');
  };

  const handleTextFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const current=captureId.current;
    const reader = new FileReader();
    reader.onload = (e) => {
      if(current!==captureId.current)return;
      setInterviewText(typeof e.target?.result === 'string' ? e.target.result : '');
      onToast(isAr ? 'تم استيراد النص بنجاح' : 'Text file imported', 'success');
    };
    reader.readAsText(file);
  };

  const resetStudio = () => {
    discardMedia();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      handleStopRecording();
    }
    cleanupHardware();setRecState('idle');
    setMetaName('');
    setMetaField('');
    setMetaLocation('');
    setMetaPrivacy(true);
    setRecordedClips([]);
    setUploadedAudio(null);
    setInterviewText('');
    setFollowUpNotes('');
    setGapReport(null);
    setGapError(null);
    setCheckedQuestions({});
    setDraftExperience(null);
    setExtractError(null);
    setRecSeconds(0);
    onToast(isAr ? 'تم تجهيز جلسة مقابلة ميدانية جديدة' : 'Ready for a new field interview', 'info');
  };

  const buildPayload = () => {
    const audioClips: Array<{ mimeType: string; data: string }> = [
      ...recordedClips.map((c) => ({ mimeType: c.mimeType, data: c.base64 })),
      ...(uploadedAudio ? [{ mimeType: uploadedAudio.mimeType, data: uploadedAudio.base64 }] : []),
    ];

    const name = metaPrivacy
      ? isAr
        ? 'مساهم (مجهول الهوية)'
        : 'Anonymous Contributor'
      : metaName.trim() || (isAr ? 'مساهم ميداني' : 'Field Contributor');

    const hasInput =
      audioClips.length > 0 || interviewText.trim().length > 0 || followUpNotes.trim().length > 0;

    return {
      hasInput,
      payload: {
        lang,
        metadata: {
          name,
          field: metaField.trim(),
          location: metaLocation.trim(),
        },
        textInput: interviewText.trim(),
        followUpNotes: followUpNotes.trim(),
        audioClips,
      },
    };
  };

  const handleDetectGaps = async () => {
    const { hasInput, payload } = buildPayload();
    if (!hasInput) {
      onToast(
        isAr
          ? 'يرجى تسجيل صوت أو رفع ملف أو كتابة نص المقابلة أولاً.'
          : 'Please record audio, upload a file, or paste text first.',
        'warning'
      );
      return;
    }

    setDetectingGaps(true);
    setGapError(null);
    try {
      const res = await atharApi.detectGaps(authToken, payload);
      setGapReport(res.report);
      setCheckedQuestions({});
    } catch (err) {
      const msg = err instanceof Error ? err.message : isAr ? 'تعذّر تحليل النواقص.' : 'Gap detection failed.';
      setGapError(msg);
      onToast(msg, 'error');
    } finally {
      setDetectingGaps(false);
    }
  };

  const handleExtractKnowledge = async () => {
    const { hasInput, payload } = buildPayload();
    if (!hasInput) {
      onToast(
        isAr ? 'يرجى إدخال تسجيل صوتي أو نص المقابلة أولاً.' : 'Please provide audio or text first.',
        'warning'
      );
      return;
    }

    setExtracting(true);
    setExtractError(null);
    try {
      const res = await atharApi.extractInterview(authToken, payload);
      const data = res.extracted;
      const draft: Experience = {
        id: `exp_${Date.now()}`,
        createdAt: Date.now(),
        lang,
        contributorName: payload.metadata.name,
        field: metaField.trim() || data.domain || '',
        location: metaLocation.trim() || '',
        ...data,
      };
      setDraftExperience(draft);
      setEditTitle(draft.title || '');
      setEditTranscript(draft.transcript || '');
      setEditContext(draft.facts?.context || '');
      setEditRules((draft.tacitKnowledge?.goldenRules || []).join('\n'));
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : isAr
            ? 'حدث خطأ أثناء التفريغ والاستخلاص.'
            : 'Transcription and extraction failed.';
      setExtractError(msg);
      onToast(msg, 'error');
    } finally {
      setExtracting(false);
    }
  };

  const handleApprove = async () => {
    if (!draftExperience) return;
    setApproving(true);
    try {
      const rulesList = editRules
        .split('\n')
        .map((r) => r.trim())
        .filter(Boolean);

      const finalExp: Experience = {
        ...draftExperience,
        title: editTitle.trim() || draftExperience.title,
        transcript: editTranscript.trim(),
        facts: {
          ...draftExperience.facts,
          context: editContext.trim(),
        },
        tacitKnowledge: {
          ...draftExperience.tacitKnowledge,
          goldenRules: rulesList,
        },
      };
      await onApproveExperience(finalExp);
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : isAr ? 'تعذّر حفظ الخبرة.' : 'Failed to save experience.',
        'error'
      );
    } finally {
      setApproving(false);
    }
  };

  return (
    <section className="view-panel space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emeraldBrand">
            {t.studioBadge}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-inkLight mt-1">
            {t.studioTitle}
          </h1>
          <p className="text-sm text-inkMuted mt-1 max-w-2xl">{t.studioSub}</p>
        </div>
        <button
          type="button"
          disabled={detectingGaps||extracting||approving}
          onClick={resetStudio}
          className="self-start sm:self-auto px-4 py-2.5 rounded-2xl bg-surface border border-emeraldBrand/25 hover:bg-surfaceLight text-emeraldBrand text-xs font-bold transition-all"
        >
          {t.newSessionBtn}
        </button>
      </div>

      <div className="field-layout grid lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-7 space-y-6">
          {/* Optional Interviewee Metadata */}
          <div className="bg-surface rounded-3xl p-5 sm:p-6 border border-emeraldBrand/15 shadow-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-extrabold text-inkLight text-sm sm:text-base">{t.metaTitle}</h2>
              <label className="flex items-center gap-2 text-xs font-bold text-inkMuted cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={metaPrivacy}
                  onChange={(e) => setMetaPrivacy(e.target.checked)}
                  className="rounded accent-emeraldBrand w-4 h-4"
                />
                <span>{t.metaPrivacy}</span>
              </label>
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="metaName" className="block text-[11px] font-bold text-inkMuted mb-1">
                  {t.metaNameLabel}
                </label>
                <input
                  id="metaName"
                  type="text"
                  disabled={metaPrivacy}
                  value={metaPrivacy?'':metaName}
                  onChange={(e) => setMetaName(e.target.value)}
                  className="w-full rounded-xl border border-emeraldBrand/20 bg-obsidian px-3 py-2 text-xs sm:text-sm text-inkLight focus:outline-none focus:border-emeraldBrand"
                />
              </div>
              <div>
                <label htmlFor="metaField" className="block text-[11px] font-bold text-inkMuted mb-1">
                  {t.metaFieldLabel}
                </label>
                <input
                  id="metaField"
                  type="text"
                  value={metaField}
                  onChange={(e) => setMetaField(e.target.value)}
                  className="w-full rounded-xl border border-emeraldBrand/20 bg-obsidian px-3 py-2 text-xs sm:text-sm text-inkLight focus:outline-none focus:border-emeraldBrand"
                />
              </div>
              <div>
                <label
                  htmlFor="metaLocation"
                  className="block text-[11px] font-bold text-inkMuted mb-1"
                >
                  {t.metaLocationLabel}
                </label>
                <input
                  id="metaLocation"
                  type="text"
                  value={metaLocation}
                  onChange={(e) => setMetaLocation(e.target.value)}
                  className="w-full rounded-xl border border-emeraldBrand/20 bg-obsidian px-3 py-2 text-xs sm:text-sm text-inkLight focus:outline-none focus:border-emeraldBrand"
                />
              </div>
            </div>
          </div>

          {/* 3 INPUT METHODS CARD */}
          <div className="bg-surface rounded-3xl border border-emeraldBrand/15 shadow-card overflow-hidden">
            <div
              role="group" aria-label={isAr?'طريقة إدخال الخبرة':'Input method'}
              className="grid grid-cols-3 border-b border-emeraldBrand/15 bg-obsidian/70 p-1.5 gap-1"
            >
              {(
                [
                  { id: 'record', icon: Mic, label: t.methodRecord },
                  { id: 'upload', icon: AudioLines, label: t.methodUpload },
                  { id: 'text', icon: FileText, label: t.methodText },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={inputMethod === tab.id}
                  onClick={() => {if(tab.id!==inputMethod)handleStopRecording();setInputMethod(tab.id)}}
                  className={
                    inputMethod === tab.id
                      ? 'py-2.5 px-2 rounded-2xl text-xs sm:text-sm font-extrabold bg-emeraldBrand text-obsidian shadow-glow transition-all flex items-center justify-center gap-1.5'
                      : 'py-2.5 px-2 rounded-2xl text-xs sm:text-sm font-semibold text-inkMuted hover:text-inkLight hover:bg-surfaceLight transition-all flex items-center justify-center gap-1.5'
                  }
                >
                  <tab.icon size={18} aria-hidden="true" className="shrink-0"/>
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            <div className="p-5 sm:p-6">
              {/* METHOD A: DIRECT AUDIO RECORDING */}
              {inputMethod === 'record' && (
                <div className="space-y-5">
                  <div className="bg-obsidian rounded-3xl p-6 border border-emeraldBrand/15 text-center space-y-4">
                    <div className="flex items-center justify-center gap-2">
                      <span
                        className={
                          recState === 'recording'
                            ? 'w-3 h-3 rounded-full bg-red-500 pulse-rec'
                            : recState === 'paused'
                              ? 'w-3 h-3 rounded-full bg-amber-400'
                              : 'w-3 h-3 rounded-full bg-emeraldBrand/30'
                        }
                      />
                      <span className="text-xs font-extrabold text-inkMuted">
                        {recState === 'recording'
                          ? t.recActive
                          : recState === 'paused'
                            ? t.recPaused
                            : t.recReady}
                      </span>
                    </div>

                    <div className="text-3xl sm:text-4xl font-extrabold text-emeraldBrand font-mono tracking-wider">
                      {formatTimer(recSeconds)}
                    </div>

                    <div aria-hidden="true" className="w-full h-16 bg-surface rounded-2xl border border-emeraldBrand/15 overflow-hidden flex items-center justify-center px-2">
                      <canvas
                        ref={canvasRef}
                        data-testid="audio-visualizer"
                        className="w-full h-full block"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                      {recState === 'idle' ? (
                        <button
                          type="button"
                          onClick={handleStartRecording}
                          className="px-5 py-3 rounded-2xl bg-emeraldBrand hover:bg-emerald-400 text-obsidian font-extrabold text-xs sm:text-sm shadow-glow transition-all flex items-center gap-2"
                        >
                          <span aria-hidden="true">●</span> <span>{t.btnStartRec}</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={handleTogglePause}
                            className="px-4 py-3 rounded-2xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-bold text-xs sm:text-sm transition-all"
                          >
                            {recState === 'paused' ? t.btnResumeRec : t.btnPauseRec}
                          </button>
                          <button
                            type="button"
                            onClick={handleStopRecording}
                            className="px-5 py-3 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-extrabold text-xs sm:text-sm transition-all"
                          >
                            {t.btnStopRec}
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {recordedClips.length > 0 && (
                    <div className="space-y-2.5">
                      {recordedClips.map((clip, idx) => (
                        <div
                          key={clip.id}
                          className="bg-obsidian rounded-2xl p-3.5 border border-emeraldBrand/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="px-2.5 py-1 rounded-lg bg-emeraldBrand text-obsidian text-[11px] font-extrabold">
                              {isAr ? `مقطع ${idx + 1}` : `Clip ${idx + 1}`}
                            </span>
                            <span className="text-xs font-mono font-bold text-inkMuted">
                              {clip.durationLabel}
                            </span>
                          </div>
                          <audio controls src={clip.url} className="h-9 flex-1 max-w-full" />
                          <button
                            type="button"
                            onClick={() =>
                              setRecordedClips((prev) => prev.filter((c) => c.id !== clip.id))
                            }
                            className="text-xs font-bold text-red-400 hover:underline self-end sm:self-center"
                          >
                            {isAr ? 'حذف' : 'Remove'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* METHOD B: UPLOAD AUDIO FILE */}
              {inputMethod === 'upload' && (
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={() => audioFileInputRef.current?.click()}
                    className="w-full border-2 border-dashed border-emeraldBrand/30 hover:border-emeraldBrand rounded-3xl p-8 text-center bg-obsidian/70 transition-all space-y-3"
                  >
                    <div className="w-12 h-12 mx-auto rounded-2xl bg-emeraldBrand/15 text-emeraldBrand flex items-center justify-center text-2xl">
                      <Headphones aria-hidden="true"/>
                    </div>
                    <div>
                      <p className="font-extrabold text-inkLight text-sm">{t.dropAudioTitle}</p>
                      <p className="text-xs text-inkMuted mt-1">{t.dropAudioSub}</p>
                    </div>
                  </button>
                  <input
                    ref={audioFileInputRef}
                    type="file"
                    accept="audio/*,.mp3,.wav,.m4a,.webm,.ogg"
                    className="hidden"
                    onChange={handleAudioFileUpload}
                  />
                  {uploadedAudio && (
                    <div className="bg-obsidian rounded-2xl p-4 border border-emeraldBrand/15 space-y-3">
                      <div className="flex items-center justify-between text-xs font-bold text-emeraldBrand">
                        <span className="truncate">{uploadedAudio.name}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setUploadedAudio(null);
                            if (audioFileInputRef.current) audioFileInputRef.current.value = '';
                          }}
                          className="text-red-400 hover:underline"
                        >
                          {isAr ? 'إزالة' : 'Remove'}
                        </button>
                      </div>
                      <audio controls src={uploadedAudio.url} className="w-full h-10" />
                    </div>
                  )}
                </div>
              )}

              {/* METHOD C: PASTE TEXT OR UPLOAD TEXT FILE */}
              {inputMethod === 'text' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="interviewTextInput"
                      className="text-xs font-extrabold text-emeraldBrand"
                    >
                      {t.pasteTextLabel}
                    </label>
                    <button
                      type="button"
                      onClick={() => textFileInputRef.current?.click()}
                      className="px-3.5 py-1.5 rounded-xl bg-surfaceLight hover:bg-emeraldBrand/20 border border-emeraldBrand/25 text-emeraldBrand text-xs font-bold transition-all"
                    >
                      {t.uploadTxtBtn}
                    </button>
                    <input
                      ref={textFileInputRef}
                      type="file"
                      accept=".txt,.md,text/plain"
                      className="hidden"
                      onChange={handleTextFileUpload}
                    />
                  </div>
                  <textarea
                    id="interviewTextInput"
                    rows={8}
                    value={interviewText}
                    onChange={(e) => setInterviewText(e.target.value)}
                    placeholder={t.pasteTextPlaceholder}
                    className="w-full rounded-2xl border border-emeraldBrand/20 bg-obsidian p-4 text-sm text-inkLight leading-relaxed focus:outline-none focus:border-emeraldBrand"
                  />
                </div>
              )}

              {/* Supplementary Follow-up Notes */}
              <div className="mt-5 pt-5 border-t border-emeraldBrand/15 space-y-2">
                <label htmlFor="followUpNotesInput" className="text-xs font-bold text-inkMuted">
                  {t.followUpNotesLabel}
                </label>
                <textarea
                  id="followUpNotesInput"
                  rows={2}
                  value={followUpNotes}
                  onChange={(e) => setFollowUpNotes(e.target.value)}
                  className="w-full rounded-2xl border border-emeraldBrand/20 bg-obsidian px-3.5 py-2.5 text-xs sm:text-sm text-inkLight focus:outline-none focus:border-emeraldBrand resize-none"
                />
              </div>

              {/* Primary Action Bar */}
              <div className="mt-5 grid sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={detectingGaps || extracting}
                  onClick={handleDetectGaps}
                  className="py-3.5 px-4 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-60 text-amber-300 border border-amber-500/40 font-extrabold text-xs sm:text-sm transition-all flex items-center justify-center gap-2"
                >
                  <Search size={18} aria-hidden="true"/>
                  <span className={detectingGaps ? 'animate-pulse' : ''}>
                    {detectingGaps
                      ? isAr
                        ? 'جارٍ فحص النواقص واقتراح الأسئلة...'
                        : 'Detecting gaps & crafting questions...'
                      : t.btnDetectGaps}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={extracting || detectingGaps}
                  onClick={handleExtractKnowledge}
                  className="py-3.5 px-4 rounded-2xl bg-emeraldBrand hover:bg-emerald-400 disabled:opacity-60 text-obsidian font-extrabold text-xs sm:text-sm shadow-glow transition-all flex items-center justify-center gap-2"
                >
                  <Sparkles size={18} aria-hidden="true"/>
                  <span className={extracting ? 'animate-pulse' : ''}>
                    {extracting
                      ? isAr
                        ? 'جارٍ التفريغ واستخلاص المعرفة الضمنية...'
                        : 'Transcribing & extracting tacit knowledge...'
                      : t.btnExtractKnowledge}
                  </span>
                </button>
              </div>

              {(gapError || extractError) && (
                <div className="mt-4 p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-between gap-3 text-xs text-red-300">
                  <span>{gapError || extractError}</span>
                  <button
                    type="button"
                    onClick={gapError ? handleDetectGaps : handleExtractKnowledge}
                    className="px-3 py-1.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-200 font-bold shrink-0"
                  >
                    {t.retryBtn}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* SMART GAP DETECTION PANEL */}
          {gapReport && (
            <div className="bg-surface rounded-3xl p-6 border-2 border-amber-500/40 shadow-card space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-emeraldBrand/15">
                <div>
                  <span className="text-xs font-extrabold text-amber-300">
                    {isAr
                      ? 'اكتشاف النواقص وأسئلة المتابعة الفورية'
                      : 'Smart Gap Detection & Follow-up Questions'}
                  </span>
                  <p className="text-xs text-inkMuted mt-0.5">{gapReport.missingSummary}</p>
                </div>
                <span className="px-3 py-1 rounded-xl bg-emeraldBrand/20 text-emeraldBrand text-xs font-extrabold">
                  {gapReport.completenessScore}%
                </span>
              </div>

              <div className="w-full h-2 rounded-full bg-obsidian overflow-hidden">
                <div
                  className="h-full bg-emeraldBrand transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, gapReport.completenessScore))}%` }}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-bold">
                {[
                  {
                    ok: gapReport.dimensions?.context,
                    label: isAr ? 'السياق والرهان' : 'Context & Stakes',
                  },
                  {
                    ok: gapReport.dimensions?.turningPoint,
                    label: isAr ? 'اللحظة الحرجة' : 'Turning Point',
                  },
                  {
                    ok: gapReport.dimensions?.decisions,
                    label: isAr ? 'القرارات والمفاضلات' : 'Decisions & Trade-offs',
                  },
                  {
                    ok: gapReport.dimensions?.tacitRules,
                    label: isAr ? 'القواعد الضمنية والأخطاء' : 'Unwritten Rules',
                  },
                ].map((d, idx) => (
                  <div
                    key={idx}
                    className={`px-2.5 py-2 rounded-xl border text-center ${
                      d.ok
                        ? 'bg-emeraldBrand/15 border-emeraldBrand/40 text-emeraldBrand'
                        : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                    }`}
                  >
                    {d.ok ? '✓' : '○'} {d.label}
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-extrabold text-inkLight">
                  {isAr
                    ? 'أسئلة متابعة مقترحة للفريق (ضع علامة عند طرح السؤال):'
                    : 'Suggested Follow-up Questions (check off as asked):'}
                </p>
                {(gapReport.followUpQuestions || []).map((q, i) => (
                  <label
                    key={i}
                    className="flex items-start gap-2.5 p-3 rounded-2xl bg-obsidian border border-emeraldBrand/15 cursor-pointer hover:border-emeraldBrand/40 transition-all text-xs sm:text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(checkedQuestions[i])}
                      onChange={(e) =>
                        setCheckedQuestions((prev) => ({ ...prev, [i]: e.target.checked }))
                      }
                      className="mt-1 rounded accent-emeraldBrand w-4 h-4 shrink-0"
                    />
                    <span className="text-inkLight leading-relaxed">
                      {i + 1}. {q}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: STRUCTURED EXTRACTION & HUMAN REVIEW */}
        <div className="lg:col-span-5 space-y-5">
          {!draftExperience ? (
            <div className="bg-surface rounded-3xl p-8 border border-dashed border-emeraldBrand/25 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-emeraldBrand/15 text-emeraldBrand flex items-center justify-center text-xl">
                ✦
              </div>
              <h3 className="font-extrabold text-inkLight text-base">{t.extractWaitingTitle}</h3>
              <p className="text-xs text-inkMuted leading-relaxed">{t.extractWaitingDesc}</p>
            </div>
          ) : (
            <div className="bg-surface rounded-3xl p-6 border-2 border-emeraldBrand/40 shadow-glow space-y-5">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-emeraldBrand/15">
                <span className="text-xs font-extrabold text-emeraldBrand">
                  {isAr ? 'مراجعة واعتماد المعرفة المستخلصة' : 'Review & Approve Extracted Knowledge'}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-emeraldBrand/20 text-emeraldBrand text-xs font-extrabold">
                  {draftExperience.qualityCheck?.completenessScore ?? 80}%
                </span>
              </div>

              <div className="space-y-3.5 text-xs">
                <div>
                  <label htmlFor="editExpTitle" className="font-bold text-inkMuted block mb-1">
                    {isAr ? 'عنوان الخبرة' : 'Experience Title'}
                  </label>
                  <input
                    id="editExpTitle"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full rounded-xl border border-emeraldBrand/20 bg-obsidian px-3 py-2 text-sm font-bold text-inkLight"
                  />
                </div>

                <div>
                  <label htmlFor="editExpTranscript" className="font-bold text-inkMuted block mb-1">
                    {isAr ? 'التفريغ النصي الكامل (قابل للتعديل)' : 'Full Transcript (Editable)'}
                  </label>
                  <textarea
                    id="editExpTranscript"
                    rows={3}
                    value={editTranscript}
                    onChange={(e) => setEditTranscript(e.target.value)}
                    className="w-full rounded-xl border border-emeraldBrand/20 bg-obsidian p-2.5 text-xs text-inkLight leading-relaxed"
                  />
                </div>

                <div className="bg-obsidian rounded-2xl p-3.5 border border-emeraldBrand/15 space-y-2">
                  <h4 className="font-extrabold text-emeraldBrand">
                    {isAr ? '1. الحقائق المروية (Observed Facts)' : '1. Observed Facts'}
                  </h4>
                  <textarea
                    rows={2}
                    aria-label={isAr?'سياق الخبرة':'Experience context'} value={editContext}
                    onChange={(e) => setEditContext(e.target.value)}
                    className="w-full rounded-xl border border-emeraldBrand/15 bg-surface p-2 text-xs text-inkLight"
                  />
                  <p className="text-[11px] font-bold text-inkMuted">
                    {isAr ? 'اللحظة الحرجة:' : 'Turning Point:'}{' '}
                    <span className="font-normal text-inkLight">
                      {draftExperience.facts?.turningPoint}
                    </span>
                  </p>
                  <ul className="list-disc list-inside text-inkLight space-y-0.5">
                    {(draftExperience.facts?.decisionsMade || []).map((x, idx) => (
                      <li key={idx}>{x}</li>
                    ))}
                  </ul>
                </div>

                <div className="bg-emeraldBrand/10 rounded-2xl p-3.5 border border-emeraldBrand/25 space-y-2">
                  <h4 className="font-extrabold text-emeraldBrand">
                    {isAr ? '2. المعرفة الضمنية (Tacit Knowledge)' : '2. Tacit Knowledge'}
                  </h4>
                  <label htmlFor="editExpRules" className="text-[11px] font-bold text-inkMuted block">
                    {isAr ? 'القواعد الذهبية (سطر لكل قاعدة):' : 'Golden Rules (one per line):'}
                  </label>
                  <textarea
                    id="editExpRules"
                    rows={3}
                    value={editRules}
                    onChange={(e) => setEditRules(e.target.value)}
                    className="w-full rounded-xl border border-emeraldBrand/20 bg-obsidian p-2 text-xs text-inkLight"
                  />
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(draftExperience.tacitKnowledge?.practicalSkills || []).map((s, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-lg bg-obsidian border border-emeraldBrand/25 text-emeraldBrand font-bold"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>

                {(draftExperience.qualityCheck?.missingGaps || []).length > 0 && (
                  <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-3 space-y-1">
                    <p className="font-extrabold text-amber-300 text-[11px]">
                      {isAr ? 'فجوات مرصودة (اختياري):' : 'Observed Gaps (Optional):'}
                    </p>
                    <ul className="list-disc list-inside text-amber-200 space-y-0.5">
                      {draftExperience.qualityCheck.missingGaps.map((g, idx) => (
                        <li key={idx}>{g}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <p className="text-sm text-inkMuted">{isAr?'راجع التفاصيل مع صاحب الخبرة وخذ موافقته. تُحفظ المقابلة مشفّرة للفريق، ويمكنك استخدام القواعد المعتمدة من «تصميم مبادرة تطبيقية».':'Review the details with the contributor and get permission. The team stores an encrypted interview. Use Design a lesson to work with approved rules.'}</p>
              <button
                type="button"
                disabled={approving}
                onClick={handleApprove}
                className="w-full py-3.5 rounded-2xl bg-emeraldBrand hover:bg-emerald-400 disabled:opacity-60 text-obsidian font-extrabold text-sm shadow-glow transition-all"
              >
                {approving
                  ? isAr
                    ? 'جارٍ الحفظ...'
                    : 'Saving...'
                  : isAr
                    ? 'اعتماد الخبرة والانتقال لمعمل المبادرات ←'
                    : 'Approve Experience & Open Initiative Lab →'}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
