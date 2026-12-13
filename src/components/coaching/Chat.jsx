/**
 * Coach <-> client conversation. Polls for new messages every 5 s while open.
 * role: 'client' (own thread) | 'coach' (thread of clientId)
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Send, Paperclip, Mic, Square, X, ArrowLeft, CheckCheck, Check, Image as ImageIcon } from 'lucide-react';
import api from '../../services/api';
import { useL, SecureImage, SecureAudio, Modal, errorText } from './shared';

const POLL_MS = 5000;

const pickMime = () => {
  if (typeof MediaRecorder === 'undefined') return null;
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
};

const Chat = ({ role = 'client', clientId, title, subtitle, onBack, onRead }) => {
  const L = useL();
  const base = role === 'coach' ? `/api/messages/thread/${clientId}` : '/api/messages/me';
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [recording, setRecording] = useState(false);
  const [recSecs, setRecSecs] = useState(0);
  const [lightbox, setLightbox] = useState(null);
  const [headTitle, setHeadTitle] = useState(title);
  const bodyRef = useRef(null);
  const lastIdRef = useRef(0);
  const recRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const fileInputRef = useRef(null);
  const stickToBottom = useRef(true);

  const scrollDown = () => requestAnimationFrame(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  });

  const load = useCallback(async () => {
    try {
      const r = await api.get(base);
      setMessages(r.data.messages);
      setHasMore(r.data.hasMore);
      lastIdRef.current = r.data.messages.at(-1)?.id || 0;
      if (role === 'client' && r.data.coach?.name) setHeadTitle((t) => t || r.data.coach.name);
      setError('');
      onRead?.();
      scrollDown();
    } catch (e) {
      setError(errorText(e, L('Could not load messages.', 'تعذر تحميل الرسائل.')));
    } finally {
      setLoading(false);
    }
  }, [base]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setLoading(true);
    setMessages([]);
    load();
  }, [load]);

  // Poll for new messages
  useEffect(() => {
    const tick = async () => {
      if (document.hidden) return;
      try {
        const r = await api.get(base, { params: { after: lastIdRef.current || undefined } });
        if (r.data.messages.length) {
          setMessages((m) => {
            const known = new Set(m.map((x) => x.id));
            return [...m, ...r.data.messages.filter((x) => !known.has(x.id))];
          });
          lastIdRef.current = r.data.messages.at(-1).id;
          onRead?.();
          if (stickToBottom.current) scrollDown();
        }
      } catch { /* offline: try again next tick */ }
    };
    const id = setInterval(tick, POLL_MS);
    return () => clearInterval(id);
  }, [base]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => {
    clearInterval(timerRef.current);
    recRef.current?.stream?.getTracks().forEach((t) => t.stop());
  }, []);

  const loadOlder = async () => {
    const first = messages[0]?.id;
    if (!first) return;
    const el = bodyRef.current;
    const prevHeight = el.scrollHeight;
    const r = await api.get(base, { params: { before: first } });
    setMessages((m) => [...r.data.messages, ...m]);
    setHasMore(r.data.hasMore);
    requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - prevHeight; });
  };

  const choose = (f) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      setError(L('Only photos can be attached.', 'يمكن إرفاق الصور فقط.'));
      return;
    }
    if (f.size > 12 * 1024 * 1024) {
      setError(L('Photo is too large (max 12 MB).', 'الصورة كبيرة جدًا (الحد 12 ميجا).'));
      return;
    }
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setError('');
  };

  const clearFile = () => {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const send = async (override) => {
    const body = text.trim();
    const attachment = override?.file || file;
    if ((!body && !attachment) || sending) return;
    setSending(true);
    setError('');
    const fd = new FormData();
    if (!override && body) fd.append('body', body);
    if (attachment) fd.append('file', attachment, attachment.name || 'voice.webm');
    if (override?.duration) fd.append('duration', String(override.duration));
    try {
      const r = await api.post(base, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setMessages((m) => [...m, r.data.message]);
      lastIdRef.current = Math.max(lastIdRef.current, r.data.message.id);
      if (!override) {
        setText('');
        clearFile();
      }
      stickToBottom.current = true;
      scrollDown();
    } catch (e) {
      setError(errorText(e, L('Message not sent. Try again.', 'لم تُرسل الرسالة. حاول مرة أخرى.')));
    } finally {
      setSending(false);
    }
  };

  const startRec = async () => {
    const mime = pickMime();
    if (mime === null || !navigator.mediaDevices?.getUserMedia) {
      setError(L('Voice notes are not supported in this browser.', 'الرسائل الصوتية غير مدعومة في هذا المتصفح.'));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunksRef.current = [];
      rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const type = (rec.mimeType || 'audio/webm').split(';')[0];
        const blob = new Blob(chunksRef.current, { type });
        const secs = recSecsRef.current;
        if (blob.size > 0 && secs >= 1 && !cancelRef.current) {
          send({ file: new File([blob], `voice.${type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm'}`, { type }), duration: secs });
        }
      };
      recRef.current = rec;
      cancelRef.current = false;
      rec.start();
      setRecording(true);
      setRecSecs(0);
      recSecsRef.current = 0;
      timerRef.current = setInterval(() => {
        recSecsRef.current += 1;
        setRecSecs(recSecsRef.current);
        if (recSecsRef.current >= 300) stopRec();
      }, 1000);
    } catch {
      setError(L('Allow microphone access to record a voice note.', 'اسمح بالوصول للميكروفون لتسجيل رسالة صوتية.'));
    }
  };
  const recSecsRef = useRef(0);
  const cancelRef = useRef(false);
  const stopRec = (cancel = false) => {
    cancelRef.current = cancel;
    clearInterval(timerRef.current);
    setRecording(false);
    if (recRef.current?.state === 'recording') recRef.current.stop();
  };

  const onKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };

  const mine = (m) => m.sender_role === role;
  let lastDay = '';
  const fmtDur = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="co-chat">
      <div className="co-chat-head">
        {onBack && <button type="button" className="co-icon-btn" onClick={onBack} aria-label={L('Back', 'رجوع')}><ArrowLeft size={18} className="rtl-flip" /></button>}
        <div className="co-avatar">{(headTitle || '?').trim().charAt(0).toUpperCase()}</div>
        <div style={{ minWidth: 0 }}>
          <strong>{headTitle || L('Your coach', 'مدربك')}</strong>
          <span>{subtitle || L('Usually replies within a few hours', 'يرد عادة خلال ساعات قليلة')}</span>
        </div>
      </div>

      <div
        className="co-chat-body"
        ref={bodyRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
      >
        {hasMore && <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" style={{ alignSelf: 'center' }} onClick={loadOlder}>{L('Load earlier messages', 'تحميل رسائل أقدم')}</button>}
        {loading && <div className="co-img-loading" style={{ height: 40, width: '60%', alignSelf: 'center' }} />}
        {!loading && !messages.length && (
          <div className="co-empty" style={{ margin: 'auto' }}>
            <div className="ico"><Send size={22} /></div>
            <h4>{role === 'client' ? L('Say hi to your coach 👋', 'قل مرحبًا لمدربك 👋') : L('No messages yet', 'لا توجد رسائل بعد')}</h4>
            <p>{role === 'client'
              ? L('Ask about your plan, send a photo of your meal or a voice note.', 'اسأل عن خطتك، أرسل صورة وجبتك أو رسالة صوتية.')
              : L('Start the conversation — clients get a push notification.', 'ابدأ المحادثة — سيصل للعميل إشعار.')}</p>
          </div>
        )}
        {messages.map((m) => {
          const day = L.date(m.created_at, { weekday: 'long', day: 'numeric', month: 'short' });
          const sep = day !== lastDay;
          lastDay = day;
          return (
            <React.Fragment key={m.id}>
              {sep && <div className="co-day">{day}</div>}
              <div className={`co-bubble ${mine(m) ? 'mine' : 'theirs'}`}>
                {m.attachment_type === 'image' && <SecureImage src={m.attachment_url} alt="" onClick={(e) => setLightbox(e.currentTarget.src)} />}
                {m.attachment_type === 'audio' && (
                  <div>
                    <SecureAudio src={m.attachment_url} />
                    {m.duration_seconds ? <small style={{ opacity: 0.8 }}>🎤 {fmtDur(m.duration_seconds)}</small> : null}
                  </div>
                )}
                {m.body}
                <div className="meta">
                  {L.time(m.created_at)}
                  {mine(m) && (m.read_at ? <CheckCheck size={13} aria-label={L('Read', 'مقروءة')} /> : <Check size={13} aria-label={L('Sent', 'أُرسلت')} />)}
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {error && <div className="aic-error" style={{ margin: '0 0.75rem 0.5rem' }}>{error}</div>}
      {preview && (
        <div className="co-attach-preview">
          <img src={preview} alt="" />
          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><ImageIcon size={14} /> {file?.name}</span>
          <button type="button" className="co-icon-btn" onClick={clearFile} aria-label={L('Remove photo', 'حذف الصورة')}><X size={16} /></button>
        </div>
      )}
      <div className="co-chat-input">
        {recording ? (
          <>
            <button type="button" className="co-round-btn" onClick={() => stopRec(true)} aria-label={L('Cancel recording', 'إلغاء التسجيل')}><X size={18} /></button>
            <div className="co-rec"><i />{L('Recording', 'جارِ التسجيل')} {fmtDur(recSecs)}</div>
            <button type="button" className="co-round-btn recording" onClick={() => stopRec(false)} aria-label={L('Stop and send', 'إيقاف وإرسال')}><Square size={16} fill="currentColor" /></button>
          </>
        ) : (
          <>
            <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={(e) => choose(e.target.files?.[0])} />
            <button type="button" className="co-round-btn" onClick={() => fileInputRef.current?.click()} aria-label={L('Attach photo', 'إرفاق صورة')} disabled={sending}><Paperclip size={18} /></button>
            <textarea
              rows={1}
              value={text}
              maxLength={4000}
              placeholder={L('Write a message…', 'اكتب رسالة…')}
              onChange={(e) => {
                setText(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.min(140, e.target.scrollHeight)}px`;
              }}
              onKeyDown={onKey}
              onPaste={(e) => {
                const img = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
                if (img) choose(img);
              }}
            />
            {text.trim() || file ? (
              <button type="button" className="co-round-btn primary" onClick={() => send()} disabled={sending} aria-label={L('Send', 'إرسال')}><Send size={17} className="rtl-flip" /></button>
            ) : (
              <button type="button" className="co-round-btn" onClick={startRec} disabled={sending} aria-label={L('Record voice note', 'تسجيل رسالة صوتية')}><Mic size={18} /></button>
            )}
          </>
        )}
      </div>

      <Modal open={!!lightbox} onClose={() => setLightbox(null)} title={L('Photo', 'صورة')} wide>
        <div className="co-lightbox"><img src={lightbox || ''} alt="" /></div>
      </Modal>
    </div>
  );
};

export default Chat;
