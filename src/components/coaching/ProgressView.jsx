/**
 * Progress dashboard for one client: weight & measurements, before/after photos,
 * strength (per-set logs), habits. Used by the client (own data) and by the coach.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Scale, Ruler, Trophy, Flame, Camera, Plus, FileDown, Dumbbell, TrendingDown, TrendingUp } from 'lucide-react';
import api from '../../services/api';
import { useL, LineChart, SecureImage, Skeleton, Stat, Modal, Chip, Empty, errorText, todayStr } from './shared';

const METRICS = [
  ['waist', 'Waist', 'الوسط', '#f97316'], ['hips', 'Hips', 'الأرداف', '#a78bfa'], ['chest', 'Chest', 'الصدر', '#60a5fa'],
  ['arms', 'Arms', 'الذراع', '#34d399'], ['thighs', 'Thighs', 'الفخذ', '#f472b6'], ['body_fat', 'Body fat %', 'نسبة الدهون %', '#eab308']
];
const POSES = [['front', 'Front', 'أمام'], ['side', 'Side', 'جانب'], ['back', 'Back', 'خلف']];

export const BeforeAfter = ({ before, after, L }) => {
  const [pos, setPos] = useState(50);
  return (
    <div className="co-compare" style={{ '--pos': `${pos}%` }}>
      <SecureImage src={`/api/checkins/photos/${before.id}`} alt="before" />
      <div className="after" style={{ position: 'absolute', inset: 0 }}><SecureImage src={`/api/checkins/photos/${after.id}`} alt="after" /></div>
      <span className="lbl b">{L.date(before.taken_at, { day: 'numeric', month: 'short' })}</span>
      <span className="lbl a">{L.date(after.taken_at, { day: 'numeric', month: 'short' })}</span>
      <div className="handle" />
      <input type="range" min="0" max="100" value={pos} onChange={(e) => setPos(Number(e.target.value))} aria-label={L('Compare photos', 'قارن الصور')} />
    </div>
  );
};

const ProgressView = ({ clientId, isCoach = false }) => {
  const L = useL();
  const [data, setData] = useState(null);
  const [strength, setStrength] = useState(null);
  const [habits, setHabits] = useState(null);
  const [error, setError] = useState('');
  const [metric, setMetric] = useState('waist');
  const [pose, setPose] = useState('front');
  const [beforeId, setBeforeId] = useState(null);
  const [afterId, setAfterId] = useState(null);
  const [exercise, setExercise] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [meas, setMeas] = useState({});
  const [saving, setSaving] = useState(false);
  const [measErr, setMeasErr] = useState('');

  const load = async () => {
    try {
      const [p, s, h] = await Promise.all([
        api.get(`/api/checkins/client/${clientId}/progress`),
        api.get(`/api/training/client/${clientId}/strength`),
        api.get(isCoach ? `/api/habits/client/${clientId}` : '/api/habits/me').catch(() => ({ data: null }))
      ]);
      setData(p.data);
      setStrength(s.data);
      setHabits(h.data);
      setExercise((cur) => cur || s.data.exercises[0]?.name || null);
    } catch (e) {
      setError(errorText(e, L('Could not load progress.', 'تعذر تحميل التقدم.')));
    }
  };
  useEffect(() => { if (clientId) load(); }, [clientId]); // eslint-disable-line react-hooks/exhaustive-deps

  const posePhotos = useMemo(() => (data?.photos || []).filter((p) => p.pose === pose), [data, pose]);
  useEffect(() => {
    setBeforeId(posePhotos[0]?.id || null);
    setAfterId(posePhotos.at(-1)?.id || null);
  }, [posePhotos]);

  if (error) return <div className="aic-error">{error}</div>;
  if (!data || !strength) return <Skeleton lines={6} />;

  const weights = data.weights.filter((w) => w.weight);
  // one point per day (last of the day)
  const weightByDay = Object.values(weights.reduce((m, w) => ({ ...m, [w.date]: w }), {}));
  const first = weightByDay[0];
  const last = weightByDay.at(-1);
  const change = first && last ? Math.round((last.weight - first.weight) * 10) / 10 : null;
  const mSeries = data.measurements.filter((m) => m[metric] != null).map((m) => ({ x: m.measured_at, y: m[metric] }));
  const firstM = mSeries[0];
  const lastM = mSeries.at(-1);
  const waistPts = data.measurements.filter((m) => m.waist != null);
  const waistChange = waistPts.length >= 2 ? Math.round((waistPts.at(-1).waist - waistPts[0].waist) * 10) / 10 : null;
  const ex = strength.exercises.find((e) => e.name === exercise);
  const before = posePhotos.find((p) => p.id === Number(beforeId));
  const after = posePhotos.find((p) => p.id === Number(afterId));

  const saveMeasurement = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMeasErr('');
    try {
      await api.post('/api/checkins/measurements', meas);
      setAddOpen(false);
      setMeas({});
      await load();
    } catch (err) {
      setMeasErr(errorText(err, L('Could not save.', 'تعذر الحفظ.')));
    } finally {
      setSaving(false);
    }
  };

  const heatLevel = (d) => (!d.total ? 0 : Math.ceil((d.done / d.total) * 4));

  return (
    <div className="co">
      <div className="co-kpis">
        <Stat icon={Scale} tone="blue" label={L('Current weight', 'الوزن الحالي')} value={last ? `${L.num(last.weight)} ${L('kg', 'كجم')}` : '—'} sub={last ? L.date(last.date) : null} />
        <Stat icon={change != null && change <= 0 ? TrendingDown : TrendingUp} tone={change != null && change <= 0 ? 'green' : 'orange'} label={L('Change since start', 'التغير منذ البداية')} value={change != null ? `${change > 0 ? '+' : ''}${L.num(change)} ${L('kg', 'كجم')}` : '—'} sub={first ? `${L('from', 'من')} ${L.num(first.weight)} · ${L.date(first.date, { day: 'numeric', month: 'short' })}` : null} />
        <Stat icon={Ruler} tone="purple" label={L('Waist change', 'تغير الوسط')} value={waistChange != null ? `${waistChange > 0 ? '+' : ''}${L.num(waistChange)} ${L('cm', 'سم')}` : '—'} sub={`${data.checkIns.length} ${L('check-ins', 'متابعات')}`} />
        <Stat icon={Trophy} tone="orange" label={L('Personal records', 'أرقام قياسية')} value={L.num(strength.totals.prs, 0)} sub={`${L.num(strength.totals.sessions, 0)} ${L('logged workouts', 'تمارين مسجلة')}`} />
      </div>

      <div className="co-grid-2">
        <div className="co-card">
          <div className="co-card-head">
            <h3><Scale size={18} /> {L('Weight', 'الوزن')}</h3>
            <div className="co-actions">
              {!isCoach && <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" onClick={() => setAddOpen(true)}><Plus size={14} /> {L('Add measurements', 'أضف قياسات')}</button>}
              <Link to={isCoach ? `/progress-report?clientId=${clientId}` : '/progress-report'} className="aic-btn aic-btn-ghost aic-btn-sm" style={{ textDecoration: 'none' }}><FileDown size={14} /> {L('PDF report', 'تقرير PDF')}</Link>
            </div>
          </div>
          <LineChart L={L} unit={` ${L('kg', 'كجم')}`} series={[{ label: L('Weight', 'الوزن'), color: '#3b82f6', points: weightByDay.map((w) => ({ x: w.date, y: w.weight })) }]} />
        </div>
        <div className="co-card">
          <div className="co-card-head">
            <h3><Ruler size={18} /> {L('Measurements', 'القياسات')}</h3>
            <select className="aic-input" style={{ width: 'auto', padding: '0.4rem 0.6rem' }} value={metric} onChange={(e) => setMetric(e.target.value)} aria-label={L('Measurement', 'القياس')}>
              {METRICS.map(([k, en, ar]) => <option key={k} value={k}>{L(en, ar)}</option>)}
            </select>
          </div>
          <LineChart L={L} unit={metric === 'body_fat' ? '%' : ` ${L('cm', 'سم')}`} series={[{ label: L(...METRICS.find((m) => m[0] === metric).slice(1, 3)), color: METRICS.find((m) => m[0] === metric)[3], points: mSeries }]} />
          {firstM && lastM && firstM !== lastM && (
            <p className="co-small" style={{ margin: 0 }}>{L('Since', 'منذ')} {L.date(firstM.x)}: <b>{lastM.y - firstM.y > 0 ? '+' : ''}{L.num(lastM.y - firstM.y)}</b></p>
          )}
        </div>
      </div>

      <div className="co-card">
        <div className="co-card-head">
          <h3><Camera size={18} /> {L('Before & after', 'قبل وبعد')}</h3>
          <div className="aic-tabs" style={{ padding: '0.2rem' }}>
            {POSES.map(([k, en, ar]) => <button key={k} type="button" className={`aic-tab ${pose === k ? 'active' : ''}`} style={{ padding: '0.4rem 0.8rem' }} onClick={() => setPose(k)}>{L(en, ar)}</button>)}
          </div>
        </div>
        {posePhotos.length < 2 ? (
          <Empty icon={Camera} title={L('Add photos in your weekly check-ins', 'أضف صورًا في متابعاتك الأسبوعية')} text={L('Once there are two photos of the same pose you can compare them here.', 'بمجرد وجود صورتين لنفس الوضعية يمكنك مقارنتهم هنا.')} />
        ) : (
          <div className="co-split" style={{ alignItems: 'center' }}>
            {before && after && <BeforeAfter before={before} after={after} L={L} />}
            <div className="co-form-grid two" style={{ alignContent: 'start' }}>
              <label><span className="co-label">{L('Before', 'قبل')}</span>
                <select className="aic-input" value={beforeId || ''} onChange={(e) => setBeforeId(e.target.value)}>
                  {posePhotos.map((p) => <option key={p.id} value={p.id}>{L.date(p.taken_at)}</option>)}
                </select>
              </label>
              <label><span className="co-label">{L('After', 'بعد')}</span>
                <select className="aic-input" value={afterId || ''} onChange={(e) => setAfterId(e.target.value)}>
                  {posePhotos.map((p) => <option key={p.id} value={p.id}>{L.date(p.taken_at)}</option>)}
                </select>
              </label>
              <p className="co-small span-all">{L('Drag across the photo to compare.', 'اسحب على الصورة للمقارنة.')}</p>
            </div>
          </div>
        )}
      </div>

      <div className="co-card">
        <div className="co-card-head">
          <h3><Dumbbell size={18} /> {L('Strength', 'القوة')}</h3>
          {strength.exercises.length > 0 && (
            <select className="aic-input" style={{ width: 'auto', maxWidth: '100%', padding: '0.4rem 0.6rem' }} value={exercise || ''} onChange={(e) => setExercise(e.target.value)} aria-label={L('Exercise', 'التمرين')}>
              {strength.exercises.map((e) => <option key={e.name} value={e.name}>{e.name}</option>)}
            </select>
          )}
        </div>
        {!strength.exercises.length ? (
          <Empty icon={Dumbbell} title={L('No logged sets yet', 'لا توجد مجموعات مسجلة بعد')} text={L('Log weight and reps during your workouts to see your strength go up.', 'سجّل الوزن والعدات في تمارينك لترى قوتك تزيد.')} />
        ) : (
          <div className="co-split">
            <div>
              {ex && (
                <>
                  <LineChart L={L} unit={` ${L('kg', 'كجم')}`} series={[{ label: L('Estimated 1-rep max', 'أقصى وزن لعدة واحدة (تقديري)'), color: '#10b981', points: ex.sessions.filter((s) => s.best_e1rm > 0).map((s) => ({ x: s.date, y: s.best_e1rm })) }]} />
                  <div className="co-actions">
                    {ex.best && <Chip tone="green">{L('Best', 'الأفضل')}: {ex.best.weight > 0 ? `${L.num(ex.best.weight)} ${L('kg', 'كجم')} × ${ex.best.reps}` : `${ex.best.reps} ${L('reps', 'عدة')}`}</Chip>}
                    {ex.change_pct != null && <Chip tone={ex.change_pct >= 0 ? 'blue' : 'amber'}>{ex.change_pct > 0 ? '+' : ''}{ex.change_pct}% {L('since first session', 'منذ أول تمرين')}</Chip>}
                    <Chip>{ex.total_sets} {L('sets', 'مجموعة')}</Chip>
                  </div>
                </>
              )}
            </div>
            <div>
              <div className="co-section-title">{L('Recent personal records', 'أحدث الأرقام القياسية')}</div>
              {!strength.recentPrs.length ? <p className="co-muted">{L('Beat your best set to set a PR 🏆', 'تخطّى أفضل مجموعة لك لتسجل رقمًا قياسيًا 🏆')}</p> : (
                <div className="co-list">
                  {strength.recentPrs.slice(0, 6).map((p, i) => (
                    <div className="co-row" key={i}>
                      <Trophy size={16} color="#eab308" />
                      <div className="co-row-main"><strong>{p.exercise}</strong><span>{p.weight > 0 ? `${L.num(p.weight)} ${L('kg', 'كجم')} × ${p.reps}` : `${p.reps} ${L('reps', 'عدة')}`} · {L.date(p.date, { day: 'numeric', month: 'short' })}</span></div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {habits && (
        <div className="co-card">
          <div className="co-card-head">
            <h3><Flame size={18} /> {L('Habits', 'العادات')}</h3>
            <div className="co-actions">
              <Chip tone="amber">🔥 {habits.perfectStreak} {L('day streak', 'يوم متتالي')}</Chip>
              <Chip tone="blue">{L('Best', 'الأفضل')}: {habits.bestStreak}</Chip>
              <Chip tone="green">{L('Last 7 days', 'آخر 7 أيام')}: {habits.adherence7}%</Chip>
            </div>
          </div>
          <div className="co-heat" aria-label={L('Last 14 days', 'آخر 14 يوم')}>
            {habits.last14.map((d) => <span key={d.date} className={`l${heatLevel(d)}`} title={`${L.date(d.date)}: ${d.done}/${d.total}`} />)}
          </div>
          <div className="co-legend co-small" style={{ marginTop: '0.5rem', justifyContent: 'space-between' }}>
            <span>{L.date(habits.last14[0]?.date, { day: 'numeric', month: 'short' })}</span>
            <span>{L('Today', 'اليوم')}</span>
          </div>
          {isCoach && habits.all && (
            <div className="co-list" style={{ marginTop: '0.75rem' }}>
              {habits.all.filter((h) => h.is_active).map((h) => (
                <div className="co-row" key={h.id}>
                  <div className="co-row-main"><strong>{L(h.label_en, h.label_ar)}</strong><span>{h.target || ''}</span></div>
                  <Chip tone={h.adherence30 >= 70 ? 'green' : h.adherence30 >= 40 ? 'amber' : 'red'}>{h.adherence30}% · 30d</Chip>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title={L('Add measurements', 'أضف قياسات')}
        footer={<><button type="button" className="aic-btn aic-btn-ghost" onClick={() => setAddOpen(false)}>{L('Cancel', 'إلغاء')}</button><button type="submit" form="meas-form" className="aic-btn aic-btn-primary" disabled={saving}>{saving ? '…' : L('Save', 'حفظ')}</button></>}>
        <form id="meas-form" onSubmit={saveMeasurement} className="co-form-grid two">
          <label className="span-all"><span className="co-label">{L('Date', 'التاريخ')}</span><input className="aic-input" type="date" max={todayStr()} value={meas.measured_at || todayStr()} onChange={(e) => setMeas({ ...meas, measured_at: e.target.value })} /></label>
          {[['weight', 'Weight (kg)', 'الوزن (كجم)'], ...METRICS.map(([k, en, ar]) => [k, `${en}${k === 'body_fat' ? '' : ' (cm)'}`, `${ar}${k === 'body_fat' ? '' : ' (سم)'}`]), ['neck', 'Neck (cm)', 'الرقبة (سم)']].map(([k, en, ar]) => (
            <label key={k}><span className="co-label">{L(en, ar)}</span><input className="aic-input" type="number" step="0.1" inputMode="decimal" value={meas[k] || ''} onChange={(e) => setMeas({ ...meas, [k]: e.target.value })} /></label>
          ))}
          {measErr && <div className="aic-error span-all">{measErr}</div>}
        </form>
      </Modal>
    </div>
  );
};

export default ProgressView;
