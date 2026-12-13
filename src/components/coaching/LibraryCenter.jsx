/** Coach: exercise library (videos + cues) and saved plan templates. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Library, Dumbbell, Utensils, Plus, Pencil, Trash2, Upload, Search, PlayCircle, LayoutTemplate } from 'lucide-react';
import api from '../../services/api';
import VideoPlayer from '../VideoPlayer';
import { useL, Skeleton, Empty, Chip, Modal, errorText } from './shared';

export const useMuscleLabels = () => {
  const L = useL();
  return {
    chest: L('Chest', 'صدر'), back: L('Back', 'ظهر'), shoulders: L('Shoulders', 'أكتاف'), biceps: L('Biceps', 'باي'), triceps: L('Triceps', 'تراي'),
    quads: L('Quads', 'أمامي'), hamstrings: L('Hamstrings', 'خلفي'), glutes: L('Glutes', 'جلوتس'), calves: L('Calves', 'سمانة'), core: L('Core', 'بطن'),
    full_body: L('Full body', 'جسم كامل'), cardio: L('Cardio', 'كارديو')
  };
};

const EQUIP = (L) => ({ barbell: L('Barbell', 'بار'), dumbbell: L('Dumbbell', 'دمبل'), machine: L('Machine', 'جهاز'), cable: L('Cable', 'كابل'), bodyweight: L('Bodyweight', 'وزن الجسم'), kettlebell: L('Kettlebell', 'كيتل بل'), band: L('Band', 'أستك'), other: L('Other', 'أخرى') });

const ExerciseEditor = ({ value, muscles, equipment, onClose, onSaved }) => {
  const L = useL();
  const M = useMuscleLabels();
  const E = EQUIP(L);
  const [form, setForm] = useState(value);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const fileRef = useRef(null);
  useEffect(() => { setForm(value); setFile(null); setError(''); setProgress(0); }, [value]);
  if (!form) return null;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const body = { name_en: form.name_en, name_ar: form.name_ar || '', muscle_group: form.muscle_group, secondary_muscles: form.secondary_muscles || '', equipment: form.equipment || '', video_url: form.video_url || '', cues_en: form.cues_en || '', cues_ar: form.cues_ar || '' };
      const r = form.id ? await api.put(`/api/exercises/${form.id}`, body) : await api.post('/api/exercises', body);
      if (file) {
        const fd = new FormData();
        fd.append('video', file);
        await api.post(`/api/exercises/${r.data.exercise.id}/video`, fd, { onUploadProgress: (e) => e.total && setProgress(Math.round((e.loaded / e.total) * 100)) });
      }
      onSaved();
    } catch (e) {
      setError(errorText(e, L('Could not save the exercise.', 'تعذر حفظ التمرين.')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={() => !busy && onClose()} wide title={form.id ? L('Edit exercise', 'تعديل التمرين') : L('New exercise', 'تمرين جديد')}
      footer={<><button type="button" className="aic-btn aic-btn-ghost" onClick={onClose} disabled={busy}>{L('Cancel', 'إلغاء')}</button><button type="button" className="aic-btn aic-btn-primary" onClick={save} disabled={busy}>{busy ? (progress ? `${progress}%` : L('Saving…', 'جارِ الحفظ…')) : L('Save', 'حفظ')}</button></>}>
      <div className="co">
        <div className="co-grid-2">
          <label className="co-field"><span className="co-label">{L('Name (English)', 'الاسم (إنجليزي)')}</span><input className="aic-input" value={form.name_en || ''} maxLength={160} onChange={set('name_en')} placeholder="Barbell Back Squat" /></label>
          <label className="co-field"><span className="co-label">{L('Name (Arabic)', 'الاسم (عربي)')}</span><input className="aic-input" dir="rtl" value={form.name_ar || ''} maxLength={160} onChange={set('name_ar')} /></label>
        </div>
        <div className="co-grid-3">
          <label className="co-field"><span className="co-label">{L('Muscle group', 'العضلة')}</span>
            <select className="aic-input" value={form.muscle_group || ''} onChange={set('muscle_group')}><option value="">—</option>{muscles.map((m) => <option key={m} value={m}>{M[m] || m}</option>)}</select>
          </label>
          <label className="co-field"><span className="co-label">{L('Equipment', 'الأداة')}</span>
            <select className="aic-input" value={form.equipment || ''} onChange={set('equipment')}><option value="">—</option>{equipment.map((m) => <option key={m} value={m}>{E[m] || m}</option>)}</select>
          </label>
          <label className="co-field"><span className="co-label">{L('Secondary muscles', 'عضلات مساعدة')}</span><input className="aic-input" value={form.secondary_muscles || ''} maxLength={160} onChange={set('secondary_muscles')} /></label>
        </div>
        <label className="co-field"><span className="co-label">{L('Demo video link', 'رابط فيديو الشرح')} <em>(YouTube, Vimeo, MP4)</em></span><input className="aic-input" value={file ? '' : form.video_url || ''} disabled={!!file} onChange={set('video_url')} placeholder="https://youtube.com/watch?v=…" /></label>
        <div className="co-actions">
          <input ref={fileRef} type="file" accept="video/mp4,video/webm,video/quicktime" hidden onChange={(e) => setFile(e.target.files?.[0] || null)} />
          <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" onClick={() => fileRef.current?.click()}><Upload size={14} /> {file ? file.name : L('…or upload a video (max 200 MB)', '…أو ارفع فيديو (حتى 200 ميجا)')}</button>
          {file && <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" onClick={() => setFile(null)}>{L('Remove', 'إزالة')}</button>}
        </div>
        <div className="co-grid-2">
          <label className="co-field"><span className="co-label">{L('Coaching cues (English)', 'نصائح الأداء (إنجليزي)')}</span><textarea className="aic-input" rows={4} maxLength={3000} value={form.cues_en || ''} onChange={set('cues_en')} placeholder={L('One cue per line', 'نصيحة في كل سطر')} /></label>
          <label className="co-field"><span className="co-label">{L('Coaching cues (Arabic)', 'نصائح الأداء (عربي)')}</span><textarea className="aic-input" dir="rtl" rows={4} maxLength={3000} value={form.cues_ar || ''} onChange={set('cues_ar')} /></label>
        </div>
        {error && <div className="aic-error">{error}</div>}
      </div>
    </Modal>
  );
};

const Exercises = () => {
  const L = useL();
  const M = useMuscleLabels();
  const E = EQUIP(L);
  const [data, setData] = useState(null);
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState('');
  const [edit, setEdit] = useState(null);
  const [play, setPlay] = useState(null);
  const load = () => api.get('/api/exercises').then((r) => setData(r.data)).catch(() => setData({ exercises: [], muscles: [], equipment: [] }));
  useEffect(() => { load(); }, []);

  const list = useMemo(() => (data?.exercises || []).filter((e) => (!muscle || e.muscle_group === muscle) && (!q || `${e.name_en} ${e.name_ar || ''}`.toLowerCase().includes(q.toLowerCase()))), [data, q, muscle]);
  const remove = async (e) => {
    if (!window.confirm(L(`Delete "${e.name_en}" from the library?`, `حذف "${e.name_ar || e.name_en}" من المكتبة؟`))) return;
    await api.delete(`/api/exercises/${e.id}`).catch(() => {});
    load();
  };

  if (!data) return <Skeleton lines={5} />;
  return (
    <div className="co">
      <div className="co-actions" style={{ justifyContent: 'space-between' }}>
        <div className="co-actions">
          <div style={{ position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', top: '50%', insetInlineStart: 10, transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input className="aic-input" style={{ paddingInlineStart: '2rem', width: 220 }} placeholder={L('Search exercises…', 'ابحث عن تمرين…')} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="aic-input" style={{ width: 170 }} value={muscle} onChange={(e) => setMuscle(e.target.value)}>
            <option value="">{L('All muscles', 'كل العضلات')}</option>
            {data.muscles.map((m) => <option key={m} value={m}>{M[m] || m}</option>)}
          </select>
        </div>
        <button type="button" className="aic-btn aic-btn-primary" onClick={() => setEdit({ name_en: '', muscle_group: '' })}><Plus size={16} /> {L('Add exercise', 'إضافة تمرين')}</button>
      </div>
      <p className="co-small">{L(`${list.length} exercises. Names that match a plan exercise show the video and cues to the client during the workout.`, `${list.length} تمرين. الأسماء المطابقة لتمارين الخطة تعرض الفيديو والنصائح للعميل أثناء التمرين.`)}</p>
      {!list.length ? <Empty icon={Dumbbell} title={L('No exercises found', 'لا توجد تمارين')} /> : (
        <div className="co-lib-grid">
          {list.map((e) => (
            <div key={e.id} className="co-lib-card">
              <h4>{L(e.name_en, e.name_ar || e.name_en)}</h4>
              {L.ar && e.name_ar && <span className="co-small">{e.name_en}</span>}
              <div className="meta">
                <Chip tone="blue">{M[e.muscle_group] || e.muscle_group}</Chip>
                {e.equipment && <Chip>{E[e.equipment] || e.equipment}</Chip>}
                {e.video_url ? <Chip tone="green">{L('Video', 'فيديو')}</Chip> : <Chip tone="amber">{L('No video', 'بدون فيديو')}</Chip>}
              </div>
              {(L.ar ? e.cues_ar || e.cues_en : e.cues_en) && <p className="co-small" style={{ margin: 0, whiteSpace: 'pre-line', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{L.ar ? e.cues_ar || e.cues_en : e.cues_en}</p>}
              <div className="co-actions" style={{ marginTop: 'auto' }}>
                {e.video_url && <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" onClick={() => setPlay(e)}><PlayCircle size={14} /> {L('Watch', 'مشاهدة')}</button>}
                <button type="button" className="co-icon-btn" aria-label={L('Edit', 'تعديل')} onClick={() => setEdit(e)}><Pencil size={15} /></button>
                <button type="button" className="co-icon-btn" aria-label={L('Delete', 'حذف')} onClick={() => remove(e)}><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
      {edit && <ExerciseEditor value={edit} muscles={data.muscles} equipment={data.equipment} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
      <Modal open={!!play} onClose={() => setPlay(null)} wide title={play ? L(play.name_en, play.name_ar || play.name_en) : ''}>
        {play && <VideoPlayer videoUrl={play.video_url} />}
      </Modal>
    </div>
  );
};

const Templates = () => {
  const L = useL();
  const [type, setType] = useState('workout');
  const [list, setList] = useState(null);
  const [view, setView] = useState(null);
  const [rename, setRename] = useState(null);
  const load = () => api.get(`/api/templates?type=${type}`).then((r) => setList(r.data.templates)).catch(() => setList([]));
  useEffect(() => { setList(null); load(); }, [type]); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = async (t) => {
    if (!window.confirm(L(`Delete template "${t.name}"?`, `حذف القالب "${t.name}"؟`))) return;
    await api.delete(`/api/templates/${t.id}`).catch(() => {});
    load();
  };
  const saveRename = async () => {
    await api.put(`/api/templates/${rename.id}`, { name: rename.name, description: rename.description || '' }).catch(() => {});
    setRename(null);
    load();
  };

  return (
    <div className="co">
      <div className="co-actions" style={{ justifyContent: 'space-between' }}>
        <div className="co-filter">
          <button type="button" className={type === 'workout' ? 'active' : ''} onClick={() => setType('workout')}><Dumbbell size={13} /> {L('Workout', 'تمرين')}</button>
          <button type="button" className={type === 'diet' ? 'active' : ''} onClick={() => setType('diet')}><Utensils size={13} /> {L('Diet', 'تغذية')}</button>
        </div>
        <p className="co-small" style={{ margin: 0 }}>{L('Save a client’s plan as a template from the client page, then load it for new clients in one click.', 'احفظ خطة أي عميل كقالب من صفحة العميل، ثم حمّلها لعملاء جدد بضغطة واحدة.')}</p>
      </div>
      {!list ? <Skeleton lines={3} /> : !list.length ? <Empty icon={LayoutTemplate} title={L('No templates yet', 'لا توجد قوالب بعد')} /> : (
        <div className="co-lib-grid">
          {list.map((t) => (
            <div key={t.id} className="co-lib-card">
              <h4>{t.name}</h4>
              {t.description && <p className="co-small" style={{ margin: 0 }}>{t.description}</p>}
              <div className="meta">
                {t.type === 'workout'
                  ? <><Chip tone="blue">{L.num(t.summary.days, 0)} {L('days', 'أيام')}</Chip><Chip>{L.num(t.summary.exercises, 0)} {L('exercises', 'تمرين')}</Chip></>
                  : <><Chip tone="green">{L.num(t.summary.meals, 0)} {L('meals', 'وجبات')}</Chip>{t.summary.calories && <Chip>{L.num(t.summary.calories, 0)} kcal</Chip>}</>}
              </div>
              <span className="co-small">{L('Updated', 'آخر تعديل')} {L.date(t.updated_at)}</span>
              <div className="co-actions" style={{ marginTop: 'auto' }}>
                <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" onClick={() => setView(t)}>{L('Preview', 'معاينة')}</button>
                <button type="button" className="co-icon-btn" aria-label={L('Rename', 'إعادة تسمية')} onClick={() => setRename({ id: t.id, name: t.name, description: t.description })}><Pencil size={15} /></button>
                <button type="button" className="co-icon-btn" aria-label={L('Delete', 'حذف')} onClick={() => remove(t)}><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!view} onClose={() => setView(null)} wide title={view?.name}>
        {view?.type === 'workout' && view.payload.selectedDays.map((d) => (
          <div key={d} style={{ marginBottom: '1rem' }}>
            <span className="co-label">{d}</span>
            <table className="co-table"><tbody>{(view.payload.schedule[d] || []).map((e, i) => <tr key={i}><td>{e.exercise_name}</td><td className="num">{e.sets} × {e.reps}</td><td className="num">{e.rest_seconds ? `${e.rest_seconds}s` : ''}</td></tr>)}</tbody></table>
          </div>
        ))}
        {view?.type === 'diet' && (
          <table className="co-table"><tbody>{view.payload.meals.map((m, i) => <tr key={i}><td><b>{m.name}</b>{m.description && <div className="co-small">{m.description}</div>}</td><td className="num">{m.calories ? `${m.calories} kcal` : ''}</td></tr>)}</tbody></table>
        )}
      </Modal>
      <Modal open={!!rename} onClose={() => setRename(null)} title={L('Rename template', 'إعادة تسمية القالب')}
        footer={<><button type="button" className="aic-btn aic-btn-ghost" onClick={() => setRename(null)}>{L('Cancel', 'إلغاء')}</button><button type="button" className="aic-btn aic-btn-primary" disabled={!rename?.name || rename.name.length < 2} onClick={saveRename}>{L('Save', 'حفظ')}</button></>}>
        {rename && <div className="co">
          <label className="co-field"><span className="co-label">{L('Name', 'الاسم')}</span><input className="aic-input" value={rename.name} maxLength={160} onChange={(e) => setRename((r) => ({ ...r, name: e.target.value }))} /></label>
          <label className="co-field"><span className="co-label">{L('Description', 'الوصف')}</span><textarea className="aic-input" rows={2} maxLength={1000} value={rename.description || ''} onChange={(e) => setRename((r) => ({ ...r, description: e.target.value }))} /></label>
        </div>}
      </Modal>
    </div>
  );
};

const LibraryCenter = () => {
  const L = useL();
  const [tab, setTab] = useState('exercises');
  return (
    <div className="co">
      <div className="co-head">
        <div>
          <h2><span className="co-head-ico"><Library size={20} /></span>{L('Library & templates', 'المكتبة والقوالب')}</h2>
          <p>{L('Exercise demos and cues your clients see while training, plus reusable plans.', 'فيديوهات ونصائح التمارين التي يراها العملاء أثناء التمرين، بالإضافة لخطط جاهزة لإعادة الاستخدام.')}</p>
        </div>
      </div>
      <div className="co-subtabs" style={{ position: 'static' }}>
        <button type="button" className={tab === 'exercises' ? 'active' : ''} onClick={() => setTab('exercises')}><Dumbbell size={15} /> {L('Exercise library', 'مكتبة التمارين')}</button>
        <button type="button" className={tab === 'templates' ? 'active' : ''} onClick={() => setTab('templates')}><LayoutTemplate size={15} /> {L('Plan templates', 'قوالب الخطط')}</button>
      </div>
      {tab === 'exercises' ? <Exercises /> : <Templates />}
    </div>
  );
};

export default LibraryCenter;
