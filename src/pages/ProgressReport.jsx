/**
 * Printable progress report (client: self, coach: ?clientId=).
 * Print → "Save as PDF" gives a shareable PDF.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Printer, ArrowLeft } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useL, Skeleton, LineChart, SecureImage, errorText } from '../components/coaching/shared';

const MEASURES = [['weight', 'Weight', 'الوزن', 'kg'], ['body_fat', 'Body fat', 'نسبة الدهون', '%'], ['waist', 'Waist', 'الوسط', 'cm'], ['hips', 'Hips', 'الأرداف', 'cm'], ['chest', 'Chest', 'الصدر', 'cm'], ['arms', 'Arms', 'الذراع', 'cm'], ['thighs', 'Thighs', 'الفخذ', 'cm']];

const ProgressReport = () => {
  const L = useL();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const clientId = params.get('clientId') || user?.id;
  const [data, setData] = useState(null);
  const [strength, setStrength] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!clientId) return;
    Promise.all([api.get(`/api/checkins/client/${clientId}/progress`), api.get(`/api/training/client/${clientId}/strength`)])
      .then(([p, s]) => { setData(p.data); setStrength(s.data); })
      .catch((e) => setError(errorText(e, L('Could not load the report.', 'تعذر تحميل التقرير.'))));
  }, [clientId]); // eslint-disable-line react-hooks/exhaustive-deps

  const body = () => {
    const byDay = Object.values(data.weights.filter((w) => w.weight).reduce((m, w) => ({ ...m, [w.date]: w }), {}));
    const fromMeas = data.measurements.filter((m) => m.weight != null).map((m) => ({ date: m.measured_at, weight: m.weight }));
    const weights = byDay.length >= fromMeas.length ? byDay : fromMeas;
    const firstW = weights[0];
    const lastW = weights.at(-1);
    const delta = (a, b) => (a != null && b != null ? Math.round((b - a) * 10) / 10 : null);
    const sign = (n) => (n == null ? '—' : `${n > 0 ? '+' : ''}${L.num(n)}`);
    const firstM = data.measurements[0];
    const lastM = data.measurements.at(-1);
    const front = data.photos.filter((p) => p.pose === 'front');
    const reviewed = data.checkIns.filter((c) => c.status === 'reviewed').length;
    const avg = (k) => {
      const v = data.checkIns.map((c) => c[k]).filter((x) => x != null);
      return v.length ? L.num(v.reduce((a, b) => a + b, 0) / v.length) : '—';
    };
    const start = data.client.subscription_start || data.client.created_at;

    return (
      <article className="co-doc">
        <div className="row">
          <div>
            <div className="brand">{L('Progress report', 'تقرير التقدم')}</div>
            <div className="muted">{data.client.name}{data.client.email ? ` · ${data.client.email}` : ''}</div>
          </div>
          <div style={{ textAlign: 'end' }}>
            <div className="muted">{L('Generated', 'تاريخ التقرير')}</div>
            <strong>{L.date(new Date())}</strong>
            <div className="muted">{L('Coaching since', 'بداية المتابعة')} {L.date(start)}</div>
          </div>
        </div>

        <div className="kpis">
          <div className="kpi"><b>{lastW ? `${L.num(lastW.weight)} ${L('kg', 'كجم')}` : '—'}</b><span>{L('Current weight', 'الوزن الحالي')}</span></div>
          <div className="kpi"><b>{sign(delta(firstW?.weight, lastW?.weight))}</b><span>{L('Weight change (kg)', 'تغير الوزن (كجم)')}</span></div>
          <div className="kpi"><b>{sign(delta(firstM?.waist, lastM?.waist))}</b><span>{L('Waist change (cm)', 'تغير الوسط (سم)')}</span></div>
          <div className="kpi"><b>{L.num(data.checkIns.length, 0)}</b><span>{L('Check-ins', 'المتابعات')} ({L.num(reviewed, 0)} {L('reviewed', 'تمت مراجعتها')})</span></div>
        </div>

        <section>
          <h3>{L('Body weight', 'وزن الجسم')}</h3>
          <LineChart L={L} unit=" kg" height={220} series={[{ label: L('Weight', 'الوزن'), color: '#2563eb', points: weights.map((w) => ({ x: w.date, y: Number(w.weight) })) }]} />
        </section>

        {data.measurements.length > 0 && (
          <section>
            <h3>{L('Measurements', 'القياسات')}</h3>
            <table>
              <thead><tr><th>{L('Measure', 'القياس')}</th><th className="num">{L('First', 'البداية')}</th><th className="num">{L('Latest', 'الأخير')}</th><th className="num">{L('Change', 'التغير')}</th></tr></thead>
              <tbody>
                {MEASURES.map(([k, en, ar, unit]) => {
                  const pts = data.measurements.filter((m) => m[k] != null);
                  if (!pts.length) return null;
                  return (
                    <tr key={k}>
                      <td>{L(en, ar)} ({unit})</td>
                      <td className="num">{L.num(pts[0][k])} <span className="muted">{L.date(pts[0].measured_at, { day: 'numeric', month: 'short' })}</span></td>
                      <td className="num">{L.num(pts.at(-1)[k])} <span className="muted">{L.date(pts.at(-1).measured_at, { day: 'numeric', month: 'short' })}</span></td>
                      <td className="num"><b>{sign(delta(pts[0][k], pts.at(-1)[k]))}</b></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}

        {front.length >= 2 && (
          <section>
            <h3>{L('Before & after', 'قبل وبعد')}</h3>
            <div className="photos" style={{ marginTop: '0.75rem' }}>
              {[front[0], front.at(-1)].map((p) => (
                <figure key={p.id} style={{ margin: 0 }}>
                  <SecureImage src={`/api/checkins/photos/${p.id}`} alt={p.pose} />
                  <figcaption className="muted" style={{ textAlign: 'center', marginTop: '0.35rem' }}>{L.date(p.taken_at)}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        {strength?.exercises?.length > 0 && (
          <section>
            <h3>{L('Strength', 'القوة')}</h3>
            <p className="muted">{L.num(strength.totals.sessions, 0)} {L('logged sessions', 'جلسة مسجلة')} · {L.num(strength.totals.sets, 0)} {L('sets', 'مجموعة')} · {L.num(strength.totals.prs, 0)} {L('personal records', 'أرقام قياسية')}</p>
            <table>
              <thead><tr><th>{L('Exercise', 'التمرين')}</th><th className="num">{L('Best set', 'أفضل مجموعة')}</th><th className="num">{L('Est. 1RM', '1RM تقديري')}</th><th className="num">{L('Progress', 'التقدم')}</th></tr></thead>
              <tbody>
                {strength.exercises.slice(0, 10).map((e) => (
                  <tr key={e.name}>
                    <td>{e.name}</td>
                    <td className="num">{e.best ? `${L.num(e.best.weight)} × ${e.best.reps}` : '—'}</td>
                    <td className="num">{e.best?.e1rm ? L.num(e.best.e1rm) : '—'}</td>
                    <td className="num">{e.change_pct != null ? `${e.change_pct > 0 ? '+' : ''}${e.change_pct}%` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {data.checkIns.length > 0 && (
          <section>
            <h3>{L('Weekly check-ins (average)', 'المتابعات الأسبوعية (المتوسط)')}</h3>
            <table>
              <tbody>
                <tr><td>{L('Training adherence', 'الالتزام بالتمرين')}</td><td className="num">{avg('training_adherence')} / 5</td><td>{L('Diet adherence', 'الالتزام بالنظام')}</td><td className="num">{avg('diet_adherence')} / 5</td></tr>
                <tr><td>{L('Energy', 'الطاقة')}</td><td className="num">{avg('energy_score')} / 5</td><td>{L('Sleep', 'النوم')}</td><td className="num">{avg('sleep_score')} / 5</td></tr>
              </tbody>
            </table>
            {data.checkIns.filter((c) => c.coach_feedback).slice(0, 3).map((c) => (
              <div key={c.id} style={{ marginTop: '0.75rem', padding: '0.75rem', borderInlineStart: '3px solid #2563eb', background: '#f8fafc', borderRadius: 8 }}>
                <div className="muted">{L('Coach feedback', 'ملاحظات الكوتش')} · {L.date(c.week_start)}</div>
                <div style={{ whiteSpace: 'pre-wrap', fontSize: '0.9rem' }}>{c.coach_feedback}</div>
              </div>
            ))}
          </section>
        )}
      </article>
    );
  };

  return (
    <section style={{ padding: '1.5rem 1rem 3rem' }} className="co">
      <div className="co-doc-actions">
        <button type="button" className="aic-btn aic-btn-ghost" onClick={() => navigate(-1)}><ArrowLeft size={16} className="rtl-flip" /> {L('Back', 'رجوع')}</button>
        {data && <button type="button" className="aic-btn aic-btn-primary" onClick={() => window.print()}><Printer size={16} /> {L('Print / Save as PDF', 'طباعة / حفظ PDF')}</button>}
      </div>
      {error && <div className="aic-error" style={{ maxWidth: 820, margin: '0 auto' }}>{error}</div>}
      {!data && !error && <div style={{ maxWidth: 820, margin: '0 auto', width: '100%' }}><Skeleton lines={6} /></div>}
      {data && body()}
    </section>
  );
};

export default ProgressReport;
