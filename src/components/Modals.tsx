import {LockKeyhole} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { I18nDict } from '../i18n.ts';
import { atharApi } from '../services/api.ts';
import type { DiagnosticCheckItem, ImpactChain, Initiative, Lang } from '../types.ts';
import { buildTrackedInitiativeUrl } from '../utils/atharLogic.ts';

function useModalFocus(open:boolean,exit:()=>void){
 const ref=useRef<HTMLDivElement>(null);
 const handler=useRef(exit);handler.current=exit;
 useEffect(()=>{
   if(!open||!ref.current)return;
   const root=ref.current, previous=document.activeElement as HTMLElement|null;
   const outside=Array.from(root.parentElement?.children??[]).filter((e):e is HTMLElement=>e instanceof HTMLElement&&e!==root&&!e.inert);
   outside.forEach(el=>el.inert=true);
   const elements=()=>Array.from(root.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),a[href],select:not(:disabled)')).filter(e=>e.getClientRects().length);
   elements()[0]?.focus();
   function key(e:KeyboardEvent){
     if(e.key==='Escape'){e.preventDefault();handler.current();return}
     if(e.key!=='Tab')return;
     const items=elements(),first=items[0],last=items.at(-1);
     if(!first||!last)return;
     if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
     else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
   }
   document.addEventListener('keydown',key);
   return()=>{document.removeEventListener('keydown',key);outside.forEach(el=>el.inert=false);previous?.focus()};
 },[open]);
 return ref;
}

interface TeamPortalModalProps {
  open: boolean;
  t: I18nDict;
  authConfigured: boolean;
  onClose: () => void;
  onAuthenticated: (token: string) => void;
}

export function TeamPortalModal({
  open,
  t,
  authConfigured,
  onClose,
  onAuthenticated,
}: TeamPortalModalProps) {
  const [code, setCode] = useState('');
  const [confirmCode, setConfirmCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setCode('');
      setConfirmCode('');
      setError(null);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  const modalRef=useModalFocus(open,onClose);
  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!authConfigured) {
      if (code.trim().length < 6) {
        setError(t.teamCodeTooShort);
        return;
      }
      if (code.trim() !== confirmCode.trim()) {
        setError(t.teamCodeMismatch);
        return;
      }
      setSubmitting(true);
      try {
        const res = await atharApi.setupTeamCode(code.trim());
        onAuthenticated(res.token);
      } catch (err) {
        setError(err instanceof Error ? err.message : t.teamCodeError);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!code.trim()) {
      setError(t.teamCodeError);
      return;
    }

    setSubmitting(true);
    try {
      const res = await atharApi.loginTeam(code.trim());
      onAuthenticated(res.token);
    } catch {
      // Never hint or leak the expected access code
      setError(t.teamCodeError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      ref={modalRef} role="dialog"
      aria-modal="true"
      aria-labelledby="team-portal-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-surface rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-emeraldBrand/30 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-emeraldBrand/15 text-emeraldBrand flex items-center justify-center text-sm">
              <LockKeyhole size={18} aria-hidden="true"/>
            </span>
            <h3 id="team-portal-modal-title" className="text-base font-extrabold text-inkLight">
              {t.teamModalTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="p-1.5 rounded-xl hover:bg-surfaceLight text-inkMuted font-bold"
          >
            ✕
          </button>
        </div>

        <p className="text-xs text-inkMuted leading-relaxed">
          {authConfigured ? t.teamModalDesc : t.teamSetupDesc}
        </p>

        <div className="space-y-3">
          <div>
            <label htmlFor="teamCodeInput" className="block text-xs font-bold text-inkLight mb-1">
              {t.teamCodeLabel}
            </label>
            <input
              ref={inputRef}
              id="teamCodeInput"
              type="password"
              autoComplete="off"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={t.teamCodePlaceholder}
              className="w-full rounded-xl border border-emeraldBrand/25 bg-obsidian px-3.5 py-2.5 text-sm text-inkLight tracking-normal focus:outline-none focus:border-emeraldBrand"
            />
          </div>

          {!authConfigured && (
            <div>
              <label
                htmlFor="teamCodeConfirmInput"
                className="block text-xs font-bold text-inkLight mb-1"
              >
                {t.teamCodeConfirmLabel}
              </label>
              <input
                id="teamCodeConfirmInput"
                type="password"
                autoComplete="off"
                value={confirmCode}
                onChange={(e) => setConfirmCode(e.target.value)}
                placeholder={t.teamCodeConfirmPlaceholder}
                className="w-full rounded-xl border border-emeraldBrand/25 bg-obsidian px-3.5 py-2.5 text-sm text-inkLight tracking-normal focus:outline-none focus:border-emeraldBrand"
              />
            </div>
          )}

          {error && <p className="text-xs font-bold text-red-400">{error}</p>}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 rounded-2xl bg-emeraldBrand hover:bg-emerald-400 disabled:opacity-60 text-obsidian font-extrabold text-sm shadow-glow transition-all"
        >
          {submitting ? '...' : authConfigured ? t.unlockPortalBtn : t.setupPortalBtn}
        </button>
      </form>
    </div>
  );
}

interface DiagnosticsModalProps {
  open: boolean;
  t: I18nDict;
  running: boolean;
  results: DiagnosticCheckItem[];
  onRerun: () => void;
  onClose: () => void;
}

export function DiagnosticsModal({
  open,
  t,
  running,
  results,
  onRerun,
  onClose,
}: DiagnosticsModalProps) {
  const modalRef=useModalFocus(open,onClose);
  if (!open) return null;

  return (
    <div
      ref={modalRef} role="dialog"
      aria-modal="true"
      aria-labelledby="diag-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
    >
      <div className="bg-surface rounded-3xl max-w-md w-full p-6 shadow-2xl border border-emeraldBrand/30 space-y-4">
        <div className="flex items-center justify-between">
          <h3 id="diag-modal-title" className="text-base font-extrabold text-emeraldBrand">
            {t.diagTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="p-1.5 rounded-xl hover:bg-surfaceLight text-inkMuted font-bold"
          >
            ✕
          </button>
        </div>

        <div className="space-y-2.5 text-xs">
          {results.map((r) => (
            <div
              key={r.id}
              data-testid={`diag-${r.id}`}
              data-status={r.status}
              className="p-3 rounded-2xl bg-obsidian border border-emeraldBrand/15 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="font-bold text-inkLight">{r.name}</p>
                <p className="text-[11px] text-inkMuted break-words">{r.detail}</p>
              </div>
              {r.status === 'ok' ? (
                <span className="shrink-0 px-2 py-0.5 rounded-md bg-emeraldBrand/20 text-emeraldBrand font-extrabold">
                  ✓ OK
                </span>
              ) : r.status === 'warn' ? (
                <span className="shrink-0 px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 font-extrabold">
                  ! WARN
                </span>
              ) : r.status === 'fail' ? (
                <span className="shrink-0 px-2 py-0.5 rounded-md bg-red-500/20 text-red-300 font-extrabold">
                  ✕ FAIL
                </span>
              ) : (
                <span className="shrink-0 px-2 py-0.5 rounded-md bg-surfaceLight text-inkMuted animate-pulse">
                  ...
                </span>
              )}
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            disabled={running}
            onClick={onRerun}
            className="flex-1 py-2.5 rounded-xl bg-surfaceLight hover:bg-emeraldBrand/20 disabled:opacity-60 text-emeraldBrand font-extrabold text-xs transition-all"
          >
            {running ? '...' : t.diagRerunBtn}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-emeraldBrand text-obsidian font-extrabold text-xs"
          >
            {t.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
}

interface PassImpactModalProps {
  open: boolean;
  lang: Lang;
  t: I18nDict;
  initiative: Initiative | null;
  onClose: () => void;
  onSaveChain: (chain: ImpactChain) => Promise<void>;
  onCopyText: (text: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

export function PassImpactModal({
  open,
  lang,
  t,
  initiative,
  onClose,
  onSaveChain,
  onCopyText,
  onToast,
}: PassImpactModalProps) {
  const isAr = lang === 'ar';
  const [sender, setSender] = useState('');
  const [recipient, setRecipient] = useState('');
  const [recipientContext, setRecipientContext] = useState('');
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<{ brief: string; trackedUrl: string } | null>(null);

  useEffect(() => {
    if (open) {
      setResult(null);
    }
  }, [open]);

  const modalRef=useModalFocus(open&&!!initiative,onClose);
  if (!open || !initiative) return null;

  const handleGenerate = async () => {
    if (!sender.trim() || !recipient.trim() || !recipientContext.trim()) {
      onToast(isAr ? 'يرجى تعبئة جميع الحقول.' : 'Please fill in all fields.', 'warning');
      return;
    }

    setGenerating(true);
    try {
      const chainId = `chain_${Date.now()}`;
      const trackedUrl = buildTrackedInitiativeUrl(
        window.location.origin,
        window.location.pathname,
        initiative.id,
        chainId
      );

      const res = await atharApi.generatePassImpact({
        lang,
        initiativeTitle: initiative.title,
        experienceContext: initiative.experienceContext,
        sender: sender.trim(),
        recipient: recipient.trim(),
        recipientContext: recipientContext.trim(),
      });

      await onSaveChain({
        id: chainId,
        createdAt: Date.now(),
        initiativeId: initiative.id,
        initiativeTitle: initiative.title,
        fromLearner: sender.trim(),
        toRecipient: recipient.trim(),
        recipientContext: recipientContext.trim(),
        brief: res.text,
        opened: false,
      });

      setResult({ brief: res.text, trackedUrl });
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذّر توليد رسالة الأثر.'
            : 'Failed to generate impact brief.',
        'error'
      );
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div
      ref={modalRef} role="dialog"
      aria-modal="true"
      aria-labelledby="pass-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
    >
      <div className="bg-surface rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-emeraldBrand/30 space-y-5 max-h-[90vh] overflow-y-auto thin-scroll">
        <div className="flex items-center justify-between">
          <h3 id="pass-modal-title" className="text-lg font-extrabold text-emeraldBrand">
            {t.passModalTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="p-2 rounded-xl hover:bg-surfaceLight text-inkMuted font-bold"
          >
            ✕
          </button>
        </div>

        <p className="text-xs text-inkMuted leading-relaxed">{t.passModalDesc}</p>

        <div className="space-y-3">
          <div>
            <label htmlFor="passSenderName" className="block text-xs font-bold text-inkLight mb-1">
              {t.senderNameLabel}
            </label>
            <input
              id="passSenderName"
              type="text"
              value={sender}
              onChange={(e) => setSender(e.target.value)}
              className="w-full rounded-xl border border-emeraldBrand/20 bg-obsidian px-3.5 py-2.5 text-sm text-inkLight focus:outline-none focus:border-emeraldBrand"
            />
          </div>
          <div>
            <label
              htmlFor="passRecipientName"
              className="block text-xs font-bold text-inkLight mb-1"
            >
              {t.recipientNameLabel}
            </label>
            <input
              id="passRecipientName"
              type="text"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              className="w-full rounded-xl border border-emeraldBrand/20 bg-obsidian px-3.5 py-2.5 text-sm text-inkLight focus:outline-none focus:border-emeraldBrand"
            />
          </div>
          <div>
            <label
              htmlFor="passRecipientContext"
              className="block text-xs font-bold text-inkLight mb-1"
            >
              {t.recipientContextLabel}
            </label>
            <textarea
              id="passRecipientContext"
              rows={2}
              value={recipientContext}
              onChange={(e) => setRecipientContext(e.target.value)}
              className="w-full rounded-xl border border-emeraldBrand/20 bg-obsidian px-3.5 py-2.5 text-sm text-inkLight focus:outline-none focus:border-emeraldBrand resize-none"
            />
          </div>

          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGenerate()}
            className="w-full py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-obsidian font-extrabold text-sm transition-all"
          >
            {generating
              ? isAr
                ? 'جارٍ صياغة رسالة الأثر...'
                : 'Crafting personalized brief...'
              : t.generatePassBtn}
          </button>
        </div>

        {result && (
          <div className="space-y-3 pt-3 border-t border-emeraldBrand/15">
            <div className="bg-obsidian rounded-2xl p-4 text-xs sm:text-sm text-inkLight leading-relaxed whitespace-pre-line border border-emeraldBrand/15">
              {result.brief}
            </div>
            <div className="text-[11px] font-mono bg-emeraldBrand/15 text-emeraldBrand p-2.5 rounded-xl break-all">
              {result.trackedUrl}
            </div>
            <button
              type="button"
              onClick={() => onCopyText(`${result.brief}\n\n${result.trackedUrl}`)}
              className="w-full py-3 rounded-2xl bg-emeraldBrand hover:bg-emerald-400 text-obsidian font-extrabold text-xs"
            >
              {isAr
                ? 'نسخ الرسالة والرابط القابل للتتبع'
                : 'Copy Personalized Brief & Tracked Link'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

interface WipeModalProps {
  open: boolean;
  t: I18nDict;
  wiping: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function WipeModal({ open, t, wiping, onCancel, onConfirm }: WipeModalProps) {
  const modalRef=useModalFocus(open,()=>{if(!wiping)onCancel()});
  if (!open) return null;

  return (
    <div
      ref={modalRef} role="dialog"
      aria-modal="true"
      aria-labelledby="wipe-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
    >
      <div className="bg-surface rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-red-500/30 space-y-4">
        <h3 id="wipe-modal-title" className="text-base font-extrabold text-inkLight">
          {t.wipeModalTitle}
        </h3>
        <p className="text-xs text-inkMuted leading-relaxed">{t.wipeModalDesc}</p>
        <div className="flex gap-2 justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl bg-surfaceLight text-inkMuted text-xs font-bold"
          >
            {t.cancelBtn}
          </button>
          <button
            type="button"
            disabled={wiping}
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white text-xs font-bold"
          >
            {wiping ? '...' : t.confirmWipeBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
