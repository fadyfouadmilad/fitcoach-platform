/** Client: today's habits (set by the coach), saved on the server, with streaks. */
import React, { useEffect, useState } from 'react';
import { Check, Flame, Droplets, Moon, Utensils, Dumbbell, Footprints, Scale, Beef, Salad, StretchHorizontal, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';
import { useL, errorText } from './shared';

export const HABIT_ICONS = { water: Droplets, sleep: Moon, meals: Utensils, workout: Dumbbell, steps: Footprints, weight: Scale, protein: Beef, veggies: Salad, stretch: StretchHorizontal, check: CheckCircle2 };

const HabitsCard = () => {
  const L = useL();
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [celebrate, setCelebrate] = useState(null);

  useEffect(() => {
    api.get('/api/habits/me').then((r) => setState(r.data)).catch((e) => setError(errorText(e, L('Could not load habits.', 'تعذر تحميل العادات.'))));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = async (h) => {
    if (busy) return;
    setBusy(h.id);
    // optimistic
    setState((s) => ({ ...s, habits: s.habits.map((x) => (x.id === h.id ? { ...x, done: !x.done } : x)) }));
    try {
      const r = await api.post(`/api/habits/me/${h.id}/toggle`, {});
      setState(r.data);
      if (r.data.milestone) setCelebrate(r.data.milestone);
      setError('');
    } catch (e) {
      setState((s) => ({ ...s, habits: s.habits.map((x) => (x.id === h.id ? { ...x, done: h.done } : x)) }));
      setError(errorText(e, L('Not saved. Check your connection.', 'لم يتم الحفظ. تحقق من الاتصال.')));
    } finally {
      setBusy(null);
    }
  };

  if (!state) {
    return (
      <section className="td-card">
        {error ? <div className="aic-error">{error}</div> : <div className="aic-skel" style={{ height: 120 }} />}
      </section>
    );
  }
  const done = state.habits.filter((h) => h.done).length;
  const total = state.habits.length;

  return (
    <section className="td-card co">
      <header className="td-card-head">
        <div className="td-title">
          <span className="ico orange"><Flame size={18} /></span>
          <div><h3>{L('Daily habits', 'العادات اليومية')}</h3><small>{L('Set by your coach', 'من إعداد مدربك')}</small></div>
        </div>
        <span className="td-count">{done}/{total}</span>
      </header>
      <div className="co-streak-hero">
        <div className="flame"><Flame size={22} /></div>
        <div>
          <strong>{state.perfectStreak} {L(state.perfectStreak === 1 ? 'day' : 'days', 'يوم')}</strong>
          <span className="co-small">{L('perfect-day streak', 'أيام متتالية بكل العادات')} · {L('best', 'الأفضل')} {state.bestStreak}</span>
        </div>
      </div>
      <div className="td-progress"><span style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
      {celebrate && (
        <div className="co-banner ok" role="status">
          <div className="co-banner-main"><span style={{ fontSize: '1.6rem' }}>🔥</span><div><strong>{L(`${celebrate}-day streak!`, `${celebrate} يوم متتالي!`)}</strong><span>{L('Amazing consistency — keep going.', 'التزام رائع — استمر.')}</span></div></div>
          <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" onClick={() => setCelebrate(null)}>OK</button>
        </div>
      )}
      <div className="co-habits">
        {state.habits.map((h) => {
          const Icon = HABIT_ICONS[h.icon] || CheckCircle2;
          return (
            <button key={h.id} type="button" className={`co-habit ${h.done ? 'done' : ''}`} onClick={() => toggle(h)} aria-pressed={h.done} disabled={busy === h.id}>
              <span className="box">{h.done && <Check size={14} strokeWidth={3} />}</span>
              <Icon size={17} className="ico" />
              <span className="txt">{L(h.label_en, h.label_ar)}{h.target && <small>{h.target}</small>}</span>
              {h.streak > 1 && <span className="streak">🔥 {h.streak}</span>}
            </button>
          );
        })}
        {!total && <p className="co-muted">{L('Your coach has not set habits yet.', 'لم يحدد المدرب عادات بعد.')}</p>}
      </div>
      {error && <div className="aic-error">{error}</div>}
    </section>
  );
};

export default HabitsCard;
