/**
 * Pieces used on the coach's client page:
 *  - <TemplateBar type getPayload onLoad defaultName />  load / save plan templates
 *  - <HabitsEditor clientId />                           the client's daily habits
 */
import React, { useEffect, useState } from 'react';
import { LayoutTemplate, Save, Plus, Trash2, ArrowUp, ArrowDown, ListChecks, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';
import { useL, Modal, Skeleton, Chip, errorText } from './shared';
import { HABIT_ICONS } from './HabitsCard';

export const TemplateBar = ({ type, getPayload, onLoad, defaultName = '' }) => {
  const L = useL();
  const [picker, setPicker] = useState(false);
  const [list, setList] = useState(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!picker) return;
    setList(null);
    api.get(`/api/templates?type=${type}`).then((r) => setList(r.data.templates)).catch(() => setList([]));
  }, [picker, type]);
  useEffect(() => { if (!msg) return undefined; const id = setTimeout(() => setMsg(''), 3000); return () => clearTimeout(id); }, [msg]);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await api.post('/api/templates', { type, name, payload: getPayload() });
      setSaveOpen(false);
      setMsg(L('Saved as template ✓', 'تم الحفظ كقالب ✓'));
    } catch (e) {
      setError(errorText(e, L('Could not save the template.', 'تعذر حفظ القالب.')));
    } finally {
      setBusy(false);
    }
  };
  const load = (t) => {
    if (!window.confirm(L(`Replace the current ${type} plan with "${t.name}"? Remember to save the plan afterwards.`, `استبدال الخطة الحالية بـ "${t.name}"؟ لا تنسَ حفظ الخطة بعد ذلك.`))) return;
    onLoad(t.payload);
    setPicker(false);
    setMsg(L('Template loaded — review and save the plan.', 'تم تحميل القالب — راجع الخطة واحفظها.'));
  };

  return (
    <div className="co" style={{ marginBottom: '1.25rem' }}>
      <div className="co-actions">
        <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" onClick={() => setPicker(true)}><LayoutTemplate size={14} /> {L('Load template', 'تحميل قالب')}</button>
        <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" onClick={() => { setName(defaultName); setError(''); setSaveOpen(true); }}><Save size={14} /> {L('Save as template', 'حفظ كقالب')}</button>
        {msg && <span className="co-small" style={{ color: '#10b981' }}>{msg}</span>}
      </div>
      <Modal open={picker} onClose={() => setPicker(false)} title={type === 'workout' ? L('Workout templates', 'قوالب التمرين') : L('Diet templates', 'قوالب التغذية')}>
        {!list ? <Skeleton lines={3} /> : !list.length ? <p className="co-muted">{L('No templates yet. Build a plan and use "Save as template".', 'لا توجد قوالب بعد. ابنِ خطة واستخدم "حفظ كقالب".')}</p> : (
          <div className="co-tpl-list">
            {list.map((t) => (
              <button key={t.id} type="button" className="co-tpl" onClick={() => load(t)}>
                <LayoutTemplate size={18} style={{ flex: 'none', color: 'var(--accent-blue-light)' }} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b>{t.name}</b>
                  <small>{t.type === 'workout' ? `${t.summary.days} ${L('days', 'أيام')} · ${t.summary.exercises} ${L('exercises', 'تمرين')}` : `${t.summary.meals} ${L('meals', 'وجبات')}${t.summary.calories ? ` · ${t.summary.calories} kcal` : ''}`}{t.description ? ` · ${t.description}` : ''}</small>
                </span>
              </button>
            ))}
          </div>
        )}
      </Modal>
      <Modal open={saveOpen} onClose={() => !busy && setSaveOpen(false)} title={L('Save as template', 'حفظ كقالب')}
        footer={<><button type="button" className="aic-btn aic-btn-ghost" onClick={() => setSaveOpen(false)}>{L('Cancel', 'إلغاء')}</button><button type="button" className="aic-btn aic-btn-primary" disabled={busy || name.trim().length < 2} onClick={save}>{L('Save', 'حفظ')}</button></>}>
        <label className="co-field"><span className="co-label">{L('Template name', 'اسم القالب')}</span><input className="aic-input" value={name} maxLength={160} onChange={(e) => setName(e.target.value)} autoFocus /></label>
        <p className="co-small">{L('Client-specific details are not included — only the plan structure.', 'لا يتم حفظ بيانات العميل — فقط هيكل الخطة.')}</p>
        {error && <div className="aic-error">{error}</div>}
      </Modal>
    </div>
  );
};

export const HabitsEditor = ({ clientId }) => {
  const L = useL();
  const [habits, setHabits] = useState(null);
  const [icons, setIcons] = useState([]);
  const [stats, setStats] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = () => api.get(`/api/habits/client/${clientId}`).then((r) => {
    setHabits(r.data.all.filter((h) => h.is_active).map((h) => ({ id: h.id, label_en: h.label_en, label_ar: h.label_ar, icon: h.icon, target: h.target || '', adherence30: h.adherence30 })));
    setIcons(r.data.icons);
    setStats({ streak: r.data.perfectStreak, best: r.data.bestStreak });
  }).catch((e) => setError(errorText(e, L('Could not load habits.', 'تعذر تحميل العادات.'))));
  useEffect(() => { load(); }, [clientId]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = (i, k, v) => setHabits((list) => list.map((h, j) => (j === i ? { ...h, [k]: v } : h)));
  const move = (i, d) => setHabits((list) => {
    const next = [...list];
    const j = i + d;
    if (j < 0 || j >= next.length) return list;
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });
  const save = async () => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      await api.put(`/api/habits/client/${clientId}`, { habits });
      setMsg(L('Saved ✓ The client sees the new list today.', 'تم الحفظ ✓ العميل سيرى القائمة الجديدة اليوم.'));
      load();
    } catch (e) {
      setError(errorText(e, L('Could not save.', 'تعذر الحفظ.')));
    } finally {
      setBusy(false);
    }
  };

  if (!habits) return error ? <div className="aic-error">{error}</div> : <Skeleton lines={4} />;
  return (
    <div className="co-card co">
      <div className="co-card-head" style={{ marginBottom: 0 }}>
        <div><h3><ListChecks size={18} /> {L('Daily habits', 'العادات اليومية')}</h3><p>{L('The checklist your client ticks every day. Last-30-day completion is shown next to each habit.', 'القائمة التي يعلّم عليها العميل يوميًا. نسبة الالتزام آخر 30 يومًا بجانب كل عادة.')}</p></div>
        {stats?.streak != null && <Chip tone="orange">🔥 {L('Streak', 'سلسلة')} {stats.streak}</Chip>}
      </div>
      {habits.map((h, i) => {
        const Icon = HABIT_ICONS[h.icon] || CheckCircle2;
        return (
          <div key={h.id || `new-${i}`} className="co-card co-habit-edit" style={{ background: 'var(--bg-primary)', padding: '0.85rem' }}>
            <div className="co-actions" style={{ justifyContent: 'space-between' }}>
              <span style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', minWidth: 0 }}>
                <span className="co-attn-ico"><Icon size={17} /></span>
                <b style={{ fontSize: '0.88rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{L(h.label_en || h.label_ar, h.label_ar || h.label_en) || L('New habit', 'عادة جديدة')}</b>
                {h.adherence30 != null && <Chip tone={h.adherence30 >= 70 ? 'green' : h.adherence30 >= 40 ? 'amber' : 'red'}>{h.adherence30}%</Chip>}
              </span>
              <span style={{ display: 'flex', gap: '0.15rem' }}>
                <button type="button" className="co-icon-btn" aria-label={L('Move up', 'لأعلى')} onClick={() => move(i, -1)} disabled={i === 0}><ArrowUp size={14} /></button>
                <button type="button" className="co-icon-btn" aria-label={L('Move down', 'لأسفل')} onClick={() => move(i, 1)} disabled={i === habits.length - 1}><ArrowDown size={14} /></button>
                <button type="button" className="co-icon-btn" aria-label={L('Remove', 'حذف')} onClick={() => setHabits((list) => list.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
              </span>
            </div>
            <div className="co-form-grid" style={{ marginTop: '0.65rem' }}>
              <input className="aic-input" value={h.label_en} maxLength={120} placeholder={L('Habit (English)', 'العادة (إنجليزي)')} aria-label={L('Habit (English)', 'العادة (إنجليزي)')} onChange={(e) => update(i, 'label_en', e.target.value)} />
              <input className="aic-input" dir="rtl" value={h.label_ar} maxLength={120} placeholder={L('Habit (Arabic)', 'العادة (عربي)')} aria-label={L('Habit (Arabic)', 'العادة (عربي)')} onChange={(e) => update(i, 'label_ar', e.target.value)} />
              <select className="aic-input" value={h.icon} onChange={(e) => update(i, 'icon', e.target.value)} aria-label={L('Icon', 'أيقونة')}>{icons.map((ic) => <option key={ic} value={ic}>{ic}</option>)}</select>
              <input className="aic-input" value={h.target} maxLength={120} placeholder={L('Target (e.g. 3 L)', 'الهدف (مثلاً 3 لتر)')} aria-label={L('Target', 'الهدف')} onChange={(e) => update(i, 'target', e.target.value)} />
            </div>
          </div>
        );
      })}
      <div className="co-actions" style={{ justifyContent: 'space-between' }}>
        <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" disabled={habits.length >= 12} onClick={() => setHabits((list) => [...list, { label_en: '', label_ar: '', icon: 'check', target: '' }])}><Plus size={14} /> {L('Add habit', 'إضافة عادة')}</button>
        <button type="button" className="aic-btn aic-btn-primary" disabled={busy} onClick={save}><Save size={16} /> {busy ? L('Saving…', 'جارِ الحفظ…') : L('Save habits', 'حفظ العادات')}</button>
      </div>
      {msg && <span className="co-small" style={{ color: '#10b981' }}>{msg}</span>}
      {error && <div className="aic-error">{error}</div>}
    </div>
  );
};
