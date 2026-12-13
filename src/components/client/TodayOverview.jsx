import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Dumbbell, Apple, Play, CreditCard, Scale, Flame, Target, MessageSquare, Calendar,
  TrendingDown, TrendingUp, Moon, ArrowLeftRight, Check
} from 'lucide-react';
import api from '../../services/api';
import './today.css';
import HabitsCard from '../coaching/HabitsCard';

const DAY_KEYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const Sparkline = ({ values }) => {
  if (values.length < 2) return null;
  const w = 120, h = 36, pad = 3;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [pad + (i * (w - 2 * pad)) / (values.length - 1), pad + ((max - v) * (h - 2 * pad)) / span]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1];
  return (
    <svg className="td-spark" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true">
      <path d={`${d} L${last[0]},${h} L${pts[0][0]},${h} Z`} className="area" />
      <path d={d} className="line" />
      <circle cx={last[0]} cy={last[1]} r="3" className="dot" />
    </svg>
  );
};

const TodayOverview = ({ user, workoutPlan, dietPlan, onOpenTab, onReplaceMeal }) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const isAr = i18n.language === 'ar';
  const locale = isAr ? 'ar-EG' : 'en-GB';
  const [ov, setOv] = useState(null);

  useEffect(() => {
    let alive = true;
    api.get('/api/v1/progress/me/overview')
      .then((r) => { if (alive) setOv(r.data?.data || null); })
      .catch(() => { if (alive) setOv(null); });
    return () => { alive = false; };
  }, []);

  const now = new Date();
  const weekday = DAY_KEYS[now.getDay()];
  const todayExercises = workoutPlan?.schedule?.[weekday] || [];
  const fmtDate = (d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(d).toLocaleDateString(locale, opts);

  // ---- KPI values ----
  const sub = ov?.subscription;
  const subActive = sub && sub.status === 'active' && sub.days_left != null && sub.days_left >= 0;
  const subProgress = sub?.total_days && sub.days_left != null
    ? Math.min(100, Math.max(0, Math.round(((sub.total_days - sub.days_left) / sub.total_days) * 100)))
    : 0;
  const planName = sub?.plan ? t(`coach.${sub.plan}`, { defaultValue: sub.plan.charAt(0).toUpperCase() + sub.plan.slice(1) }) : null;

  const weight = ov?.weight;
  const change = weight?.change;
  const training = ov?.training;
  const macros = dietPlan?.macro_grams;


  return (
    <div className="td animate-fade-in-up">
      {/* Header */}
      <div className="td-head">
        <div>
          <span className="td-date"><Calendar size={14} />{now.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <h2>{t('dashboard.todayOverview')}</h2>
          <p>{t('dashboard.todayQuote')}</p>
        </div>
      </div>

      {/* KPI tiles */}
      <div className="td-kpis">
        <div className="td-kpi">
          <div className="td-kpi-top"><span className="ico blue"><CreditCard size={16} /></span>{t('today.kpi.plan')}</div>
          {sub && sub.end_date ? (
            <>
              <div className="td-kpi-val">{subActive ? t('today.kpi.daysLeft', { count: sub.days_left }) : t('today.kpi.expired')}</div>
              <div className="td-kpi-sub">{planName ? `${planName} · ` : ''}{t('today.renews', { date: fmtDate(sub.end_date) })}</div>
              <div className="td-progress"><span style={{ width: `${subProgress}%` }} /></div>
            </>
          ) : (
            <div className="td-kpi-val muted">{ov ? t('today.kpi.noPlan') : '—'}</div>
          )}
        </div>

        <div className="td-kpi">
          <div className="td-kpi-top"><span className="ico green"><Scale size={16} /></span>{t('today.kpi.weight')}</div>
          {weight?.current != null ? (
            <div className="td-kpi-row">
              <div>
                <div className="td-kpi-val">{weight.current} <small>kg</small></div>
                {change != null && (
                  <div className={`td-kpi-sub ${change < 0 ? 'down' : change > 0 ? 'up' : ''}`}>
                    {change < 0 ? <TrendingDown size={13} /> : <TrendingUp size={13} />}
                    {t('today.kpi.change', { value: change > 0 ? `+${change}` : change })}
                  </div>
                )}
              </div>
              <Sparkline values={weight.entries.map((e) => e.weight)} />
            </div>
          ) : (
            <div className="td-kpi-val muted">{ov ? t('today.kpi.noWeight') : '—'}</div>
          )}
        </div>

        <div className="td-kpi">
          <div className="td-kpi-top"><span className="ico orange"><Flame size={16} /></span>{t('today.kpi.training')}</div>
          <div className="td-kpi-val">{training ? t('today.kpi.sessions', { count: training.sessions_this_week }) : '—'}</div>
          {training && (
            <>
              <div className="td-kpi-sub">{t('today.kpi.minutes', { count: training.minutes_this_week })}</div>
              <div className="td-week">
                {training.week.map((d) => (
                  <span key={d.date} className={d.sessions ? 'on' : ''} title={fmtDate(d.date, { weekday: 'short', day: 'numeric' })}>
                    {new Date(d.date).toLocaleDateString(locale, { weekday: 'narrow' })}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="td-kpi">
          <div className="td-kpi-top"><span className="ico purple"><Target size={16} /></span>{t('today.kpi.calories')}</div>
          <div className="td-kpi-val">{dietPlan?.total_calories ? <>{dietPlan.total_calories.toLocaleString(locale)} <small>kcal</small></> : '—'}</div>
          {macros && <div className="td-kpi-sub">{t('today.kpi.macroSplit', { p: macros.protein, c: macros.carbs, f: macros.fats })}</div>}
          {dietPlan?.protein_percentage != null && (
            <div className="td-macro-bar">
              <span className="c-protein" style={{ width: `${dietPlan.protein_percentage}%` }} />
              <span className="c-carbs" style={{ width: `${dietPlan.carbs_percentage}%` }} />
              <span className="c-fats" style={{ width: `${dietPlan.fat_percentage}%` }} />
            </div>
          )}
        </div>
      </div>

      <div className="td-grid">
        <div className="td-col">
          {/* Workout */}
          <section className="td-card">
            <header className="td-card-head">
              <div className="td-title"><span className="ico blue"><Dumbbell size={18} /></span>
                <div>
                  <h3>{t('today.workoutTitle')}</h3>
                  <small>{!workoutPlan ? t('today.noWorkoutPlan') : todayExercises.length ? t('today.exercises', { count: todayExercises.length }) : t('today.restDay')}</small>
                </div>
              </div>
              {workoutPlan && <button type="button" className="td-link" onClick={() => onOpenTab('workout')}>{t('today.viewWeek')}</button>}
            </header>
            {workoutPlan && todayExercises.length > 0 ? (
              <>
                <ul className="td-ex">
                  {todayExercises.slice(0, 5).map((ex, i) => (
                    <li key={i}>
                      <span className="n">{i + 1}</span>
                      <span className="name">{ex.exercise_name || ex.name}</span>
                      <span className="sr">{ex.sets || '–'} × {ex.reps || '–'}</span>
                    </li>
                  ))}
                  {todayExercises.length > 5 && <li className="more">+{todayExercises.length - 5}</li>}
                </ul>
                <Link to={`/start-workout?day=${weekday}`} className="td-cta"><Play size={18} fill="currentColor" />{t('today.start')}</Link>
              </>
            ) : workoutPlan ? (
              <div className="td-empty"><Moon size={22} />{t('today.restDay')}</div>
            ) : null}
          </section>

          {/* Nutrition */}
          <section className="td-card">
            <header className="td-card-head">
              <div className="td-title"><span className="ico green"><Apple size={18} /></span>
                <div>
                  <h3>{t('today.nutritionTitle')}</h3>
                  <small>{dietPlan ? dietPlan.title : t('today.noDiet')}</small>
                </div>
              </div>
              {dietPlan && <button type="button" className="td-link" onClick={() => onOpenTab('diet')}>{t('today.viewDiet')}</button>}
            </header>
            {dietPlan?.meals?.length > 0 && (
              <ul className="td-meals">
                {dietPlan.meals.map((m, i) => (
                  <li key={m.id || i}>
                    <span className="n">{m.number || i + 1}</span>
                    <div className="body">
                      <div className="row1"><strong>{m.name}</strong><span className="kcal">{m.macros?.calories || m.calories} kcal</span></div>
                      {m.ingredients && <p>{m.ingredients}</p>}
                      {m.macros && (
                        <div className="mac"><span><i className="c-protein" />P {m.macros.protein}g</span><span><i className="c-carbs" />C {m.macros.carbs}g</span><span><i className="c-fats" />F {m.macros.fats}g</span></div>
                      )}
                    </div>
                    <button type="button" className="td-swap" onClick={() => onReplaceMeal(m)} title={t('today.replace')} aria-label={t('today.replace')}>
                      <ArrowLeftRight size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="td-col">
          {/* Coach notes */}
          <section className="td-card">
            <header className="td-card-head">
              <div className="td-title"><span className="ico blue"><MessageSquare size={18} /></span>
                <div><h3>{t('today.coachNotes')}</h3>{ov?.coach?.name && <small>{ov.coach.name}</small>}</div>
              </div>
            </header>
            {ov?.coach?.training_goals || ov?.coach?.nutrition_notes ? (
              <dl className="td-notes">
                {ov.coach.training_goals && (<><dt>{t('today.goal')}</dt><dd>{ov.coach.training_goals}</dd></>)}
                {ov.coach.nutrition_notes && (<><dt>{t('today.nutritionNotes')}</dt><dd>{ov.coach.nutrition_notes}</dd></>)}
              </dl>
            ) : <p className="td-muted">{t('today.noNotes')}</p>}
          </section>

          {/* Habits (server-side, set by the coach) */}
          <HabitsCard />

          {/* Weight */}
          <section className="td-card">
            <header className="td-card-head">
              <div className="td-title"><span className="ico green"><Scale size={18} /></span>
                <div><h3>{t('today.weightTitle')}</h3>{weight?.entries?.length ? <small>{fmtDate(weight.entries[weight.entries.length - 1].date)}</small> : null}</div>
              </div>
            </header>
            {weight?.entries?.length ? (
              <ul className="td-wlist">
                {weight.entries.slice(-4).reverse().map((e, i) => (
                  <li key={i}><span>{fmtDate(e.date, { day: 'numeric', month: 'short' })}</span><strong>{e.weight} kg</strong>{e.body_fat != null && <small>{e.body_fat}% BF</small>}</li>
                ))}
              </ul>
            ) : <p className="td-muted">{t('today.kpi.noWeight')}</p>}
            <button type="button" className="td-btn" onClick={() => navigate('/client-settings')}>{t('today.logWeight')}</button>
          </section>
        </aside>
      </div>
    </div>
  );
};

export default TodayOverview;
