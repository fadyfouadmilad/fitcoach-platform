/** Client: weekly check-in form + history with coach feedback. */
import React, { useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, Camera, CheckCircle2, Clock, MessageSquare, Scale, ChevronDown, ChevronUp, Lock } from 'lucide-react';
import api from '../../services/api';
import { useL, ScorePicker, SecureImage, Skeleton, Chip, Modal, errorText } from './shared';

const MEASURES = [
  ['weight', 'Weight', 'الوزن', 'kg', 'كجم', true],
  ['body_fat', 'Body fat', 'نسبة الدهون', '%', '%'],
  ['waist', 'Waist', 'الوسط', 'cm', 'سم'],
  ['hips', 'Hips', 'الأرداف', 'cm', 'سم'],
  ['chest', 'Chest', 'الصدر', 'cm', 'سم'],
  ['arms', 'Arms', 'الذراع', 'cm', 'سم'],
  ['thighs', 'Thighs', 'الفخذ', 'cm', 'سم']
];
const SCORES = [
  ['sleep_score', 'Sleep quality', 'جودة النوم', 'Poor', 'سيئة', 'Great', 'ممتازة'],
  ['energy_score', 'Energy', 'الطاقة', 'Low', 'منخفضة', 'High', 'عالية'],
  ['hunger_score', 'Hunger', 'الجوع', 'None', 'لا يوجد', 'Very hungry', 'جوع شديد', true],
  ['stress_score', 'Stress', 'الضغط', 'Calm', 'هادئ', 'Very stressed', 'ضغط شديد', true],
  ['training_adherence', 'Followed training', 'الالتزام بالتمرين', 'Not at all', 'إطلاقًا', '100%', '100%'],
  ['diet_adherence', 'Followed diet', 'الالتزام بالأكل', 'Not at all', 'إطلاقًا', '100%', '100%']
];
const POSES = [['front', 'Front', 'أمام'], ['side', 'Side', 'جانب'], ['back', 'Back', 'خلف']];

const emptyForm = () => ({ ...Object.fromEntries(MEASURES.map(([k]) => [k, ''])), ...Object.fromEntries(SCORES.map(([k]) => [k, null])), wins: '', struggles: '', notes: '' });

const CheckInTab = ({ onSubmitted }) => {
  const L = useL();
  const [data, setData] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [photos, setPhotos] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [open, setOpen] = useState(null);
  const [zoom, setZoom] = useState(null);
  const [editing, setEditing] = useState(false);

  const load = async () => {
    try {
      const r = await api.get('/api/checkins/me');
      setData(r.data);
      const c = r.data.current;
      if (c) {
        setForm({
          ...emptyForm(),
          ...Object.fromEntries(MEASURES.map(([k]) => [k, c[k] ?? ''])),
          ...Object.fromEntries(SCORES.map(([k]) => [k, c[k] ?? null])),
          wins: c.wins || '', struggles: c.struggles || '', notes: c.notes || ''
        });
      } else {
        // Pre-fill measurements from last check-in to save typing
        const last = r.data.history[0];
        if (last) setForm((f) => ({ ...f, ...Object.fromEntries(MEASURES.filter(([k]) => k !== 'weight').map(([k]) => [k, last[k] ?? ''])) }));
      }
    } catch (e) {
      setError(errorText(e, L('Could not load check-ins.', 'تعذر تحميل المتابعات.')));
    }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => Object.values(photos).forEach((p) => URL.revokeObjectURL(p.url)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const pick = (pose, file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return setError(L('Please choose a photo.', 'اختر صورة من فضلك.'));
    if (file.size > 12 * 1024 * 1024) return setError(L('Photo is too large (max 12 MB).', 'الصورة كبيرة جدًا (الحد 12 ميجا).'));
    setError('');
    setPhotos((p) => {
      if (p[pose]) URL.revokeObjectURL(p[pose].url);
      return { ...p, [pose]: { file, url: URL.createObjectURL(file) } };
    });
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const w = parseFloat(form.weight);
    if (!(w >= 20 && w <= 400)) return setError(L('Enter your weight (20–400 kg).', 'أدخل وزنك (20–400 كجم).'));
    setSaving(true);
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => v !== '' && v != null && fd.append(k, v));
    Object.entries(photos).forEach(([pose, p]) => fd.append(pose, p.file));
    try {
      await api.post('/api/checkins/me', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setPhotos({});
      setSaved(true);
      setEditing(false);
      await load();
      onSubmitted?.();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(errorText(err, L('Check-in not sent. Try again.', 'لم تُرسل المتابعة. حاول مرة أخرى.')));
    } finally {
      setSaving(false);
    }
  };

  const dayName = useMemo(() => {
    if (!data) return '';
    const names = L.ar ? ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'] : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return names[data.checkinDay];
  }, [data, L]);

  if (!data) return error ? <div className="aic-error">{error}</div> : <Skeleton lines={5} />;
  const c = data.current;
  const showForm = !c || editing;

  return (
    <div className="co">
      {c ? (
        <div className={`co-banner ${c.status === 'reviewed' ? 'ok' : ''}`}>
          <div className="co-banner-main">
            <div className="co-banner-ico">{c.status === 'reviewed' ? <CheckCircle2 size={20} color="#10b981" /> : <Clock size={20} />}</div>
            <div>
              <strong>{c.status === 'reviewed' ? L('Your coach reviewed this week ✅', 'المدرب راجع متابعتك هذا الأسبوع ✅') : L('Check-in sent — waiting for your coach', 'تم إرسال المتابعة — في انتظار المدرب')}</strong>
              <span>{L('Week of', 'أسبوع')} {L.date(data.weekStart)} · {L.num(c.weight)} {L('kg', 'كجم')}</span>
            </div>
          </div>
          {c.status !== 'reviewed' && !editing && <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" onClick={() => setEditing(true)}>{L('Edit check-in', 'تعديل المتابعة')}</button>}
        </div>
      ) : (
        <div className={`co-banner ${data.isDue ? 'warn' : ''}`}>
          <div className="co-banner-main">
            <div className="co-banner-ico"><ClipboardCheck size={20} /></div>
            <div>
              <strong>{data.isDue ? L('Your weekly check-in is due', 'حان وقت متابعتك الأسبوعية') : L('Weekly check-in', 'المتابعة الأسبوعية')}</strong>
              <span>{L(`Every ${dayName} · takes about 2 minutes`, `كل ${dayName} · تستغرق دقيقتين تقريبًا`)}</span>
            </div>
          </div>
          <Chip tone={data.isDue ? 'amber' : 'blue'}>{L('Due', 'الموعد')} {L.date(data.dueDate, { weekday: 'short', day: 'numeric', month: 'short' })}</Chip>
        </div>
      )}
      {saved && !error && <div className="co-banner ok"><div className="co-banner-main"><CheckCircle2 size={20} color="#10b981" /><strong>{L('Sent! Your coach has been notified.', 'تم الإرسال! تم إبلاغ المدرب.')}</strong></div></div>}

      {c?.coach_feedback && (
        <div className="co-card">
          <div className="co-card-head"><h3><MessageSquare size={18} /> {L('Coach feedback', 'رد المدرب')}</h3><span className="co-small">{L.date(c.reviewed_at)}</span></div>
          <div className="co-quote coach">{c.coach_feedback}</div>
        </div>
      )}

      {showForm && (
        <form className="co-card" onSubmit={submit} noValidate>
          <div className="co-card-head">
            <div>
              <h3><Scale size={18} /> {L('This week', 'هذا الأسبوع')}</h3>
              <p>{L('Weigh yourself in the morning after the bathroom, before eating.', 'وزن نفسك الصبح بعد الحمام وقبل الأكل.')}</p>
            </div>
          </div>
          <div className="co-section-title">{L('Body', 'الجسم')}</div>
          <div className="co-form-grid">
            {MEASURES.map(([k, en, ar, uen, uar, req]) => (
              <label key={k}>
                <span className="co-label">{L(en, ar)} <em>({L(uen, uar)})</em>{req ? ' *' : ''}</span>
                <input className="aic-input" type="number" inputMode="decimal" step="0.1" min="0" value={form[k]} onChange={(e) => set(k, e.target.value)} required={req} />
              </label>
            ))}
          </div>

          <div className="co-section-title">{L('How was your week?', 'كيف كان أسبوعك؟')}</div>
          <div className="co-form-grid three">
            {SCORES.map(([k, en, ar, lowEn, lowAr, highEn, highAr, invert]) => (
              <div className="co-score-block" key={k}>
                <span>{L(en, ar)}</span>
                <ScorePicker name={L(en, ar)} value={form[k]} onChange={(v) => set(k, v)} low={L(lowEn, lowAr)} high={L(highEn, highAr)} invert={invert} />
              </div>
            ))}
          </div>

          <div className="co-section-title">{L('Progress photos', 'صور التقدم')} <em className="co-small" style={{ textTransform: 'none', letterSpacing: 0 }}>· {L('private — only you and your coach', 'خاصة — لك وللمدرب فقط')}</em></div>
          <div className="co-photo-slots">
            {POSES.map(([pose, en, ar]) => {
              const existing = c?.photos?.find((p) => p.pose === pose);
              return (
                <label key={pose} className="co-photo-slot">
                  <input type="file" accept="image/*" capture="environment" onChange={(e) => pick(pose, e.target.files?.[0])} />
                  {photos[pose] ? <img src={photos[pose].url} alt="" /> : existing ? <SecureImage src={`/api/checkins/photos/${existing.id}`} alt="" /> : (
                    <><Camera size={22} />{L('Add photo', 'أضف صورة')}</>
                  )}
                  <span className="tag">{L(en, ar)}</span>
                </label>
              );
            })}
          </div>
          <p className="co-small" style={{ marginTop: '0.5rem' }}>{L('Same place, same light, same clothes each week makes changes easy to see.', 'نفس المكان والإضاءة والملابس كل أسبوع يوضح التغيير بسهولة.')}</p>

          <div className="co-section-title">{L('Notes for your coach', 'ملاحظات للمدرب')}</div>
          <div className="co-form-grid two">
            <label><span className="co-label">{L('Wins this week', 'إنجازات الأسبوع')}</span><textarea className="aic-input" maxLength={2000} value={form.wins} onChange={(e) => set('wins', e.target.value)} placeholder={L('e.g. hit all 4 workouts, more energy', 'مثلاً: التزمت بالـ4 تمارين، طاقتي أحسن')} /></label>
            <label><span className="co-label">{L('Struggles', 'صعوبات')}</span><textarea className="aic-input" maxLength={2000} value={form.struggles} onChange={(e) => set('struggles', e.target.value)} placeholder={L('e.g. weekend eating, poor sleep', 'مثلاً: الأكل في الويك إند، نوم قليل')} /></label>
            <label className="span-all"><span className="co-label">{L('Anything else?', 'أي شيء آخر؟')}</span><textarea className="aic-input" maxLength={2000} value={form.notes} onChange={(e) => set('notes', e.target.value)} /></label>
          </div>

          {error && <div className="aic-error">{error}</div>}
          <div className="co-actions end" style={{ marginTop: '1rem' }}>
            {editing && <button type="button" className="aic-btn aic-btn-ghost" onClick={() => { setEditing(false); setPhotos({}); }}>{L('Cancel', 'إلغاء')}</button>}
            <button type="submit" className="aic-btn aic-btn-primary" disabled={saving}>{saving ? L('Sending…', 'جارِ الإرسال…') : c ? L('Update check-in', 'تحديث المتابعة') : L('Send check-in', 'إرسال المتابعة')}</button>
          </div>
        </form>
      )}

      <div className="co-card">
        <div className="co-card-head"><h3>{L('Previous check-ins', 'المتابعات السابقة')}</h3><span className="co-small">{data.history.length}</span></div>
        {!data.history.length ? <p className="co-muted">{L('Your check-ins will appear here.', 'ستظهر متابعاتك هنا.')}</p> : (
          <div className="co-list">
            {data.history.map((h, i) => {
              const prev = data.history[i + 1];
              const diff = prev?.weight != null && h.weight != null ? Math.round((h.weight - prev.weight) * 10) / 10 : null;
              const isOpen = open === h.id;
              return (
                <div key={h.id}>
                  <div className="co-row clickable" onClick={() => setOpen(isOpen ? null : h.id)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpen(isOpen ? null : h.id)}>
                    <div className="co-row-main">
                      <strong>{L('Week of', 'أسبوع')} {L.date(h.week_start)}</strong>
                      <span>{L.num(h.weight)} {L('kg', 'كجم')}{diff != null && <span className={`co-delta ${diff <= 0 ? 'down' : 'up'}`}> ({diff > 0 ? '+' : ''}{L.num(diff)})</span>}{h.waist ? ` · ${L('waist', 'الوسط')} ${L.num(h.waist)}` : ''} · {h.photos.length} {L('photos', 'صور')}</span>
                    </div>
                    {h.status === 'reviewed' ? <Chip tone="green">{L('Reviewed', 'تمت المراجعة')}</Chip> : <Chip tone="amber">{L('Pending', 'قيد المراجعة')}</Chip>}
                    {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </div>
                  {isOpen && (
                    <div style={{ padding: '0.25rem 0 1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {h.photos.length > 0 && (
                        <div className="co-thumbs">
                          {h.photos.map((p) => <SecureImage key={p.id} src={`/api/checkins/photos/${p.id}`} alt={p.pose} onClick={(e) => setZoom(e.currentTarget.src)} />)}
                        </div>
                      )}
                      {(h.wins || h.struggles) && <div className="co-quote">{[h.wins && `✅ ${h.wins}`, h.struggles && `⚠️ ${h.struggles}`].filter(Boolean).join('\n')}</div>}
                      {h.coach_feedback ? <div className="co-quote coach"><strong>{L('Coach', 'المدرب')}: </strong>{h.coach_feedback}</div> : <span className="co-small"><Lock size={12} /> {L('Waiting for coach feedback', 'في انتظار رد المدرب')}</span>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      <Modal open={!!zoom} onClose={() => setZoom(null)} title={L('Photo', 'صورة')} wide><div className="co-lightbox"><img src={zoom || ''} alt="" /></div></Modal>
    </div>
  );
};

export default CheckInTab;
