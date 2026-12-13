import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Dumbbell, Calendar, Apple, RefreshCw, Play, Cpu, Flame, Timer, CheckCircle2, Sparkles, ClipboardCheck, LineChart as LineChartIcon, MessageCircle, CreditCard } from 'lucide-react';
import api from '../services/api';
import { workoutService, dietService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import MealReplacerModal from '../components/MealReplacerModal';
import { useTranslation } from 'react-i18next';
import LoadingScreen from '../components/LoadingScreen';
import AiNutritionCoach from '../components/ai/AiNutritionCoach';
import TodayOverview from '../components/client/TodayOverview';
import CheckInTab from '../components/coaching/CheckInTab';
import ProgressView from '../components/coaching/ProgressView';
import Chat from '../components/coaching/Chat';

const TABS = ['today', 'workout', 'diet', 'checkin', 'progress', 'messages', 'ai'];

const ClientDashboard = () => {
  const { t } = useTranslation();
  const { user } = useAuth();

  // Tab state, kept in the URL (?tab=) so notifications can deep-link
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = TABS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'today';
  const setActiveTab = (tab) => {
    setSearchParams(tab === 'today' ? {} : { tab }, { replace: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const [badges, setBadges] = useState({ unread: 0, checkinDue: false });
  const loadBadges = useCallback(async () => {
    try {
      const [m, c] = await Promise.all([api.get('/api/messages/unread'), api.get('/api/checkins/me')]);
      setBadges({ unread: m.data.unread, checkinDue: Boolean(c.data.isDue) });
    } catch { /* badges are optional */ }
  }, []);
  useEffect(() => {
    loadBadges();
    const id = setInterval(loadBadges, 30000);
    return () => clearInterval(id);
  }, [loadBadges]);

  // Plan Data State
  const [workoutPlan, setWorkoutPlan] = useState(null);
  const [dietPlan, setDietPlan] = useState(null);
  const [workoutHistory, setWorkoutHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Meal replacement modal state
  const [replacerOpen, setReplacerOpen] = useState(false);
  const [selectedMeal, setSelectedMeal] = useState(null);

  // silent = background refresh: keep the current screen instead of showing the loader
  const loadDashboardData = async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const [workoutRes, dietRes, historyRes] = await Promise.all([
        workoutService.getMyWorkout(),
        dietService.getMyDiet(),
        workoutService.getWorkoutHistory().catch(err => {
          console.warn('Could not load workout history:', err);
          return { data: { success: false, data: [] } };
        })
      ]);

      if (workoutRes.data && workoutRes.data.success) {
        setWorkoutPlan(workoutRes.data.data);
      }
      if (dietRes.data && dietRes.data.success) {
        setDietPlan(dietRes.data.data);
      }
      if (historyRes && historyRes.data && historyRes.data.success) {
        setWorkoutHistory(historyRes.data.data);
      }
    } catch (err) {
      console.error('Error loading dashboard data:', err);
      if (!silent) setError(t('dashboard.loadError', 'Unable to load your plans. Please check your connection.'));
    } finally {
      setLoading(false);
    }
  };

  // Poll plans every 30 seconds
  useEffect(() => {
    loadDashboardData();
    const interval = setInterval(() => loadDashboardData(true), 30000);
    return () => clearInterval(interval);
  }, []);

  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  return (
    <section className="dashboard-page animate-fade-in-up">
      <div className="container">
        
        {/* Dashboard Header */}
        <div className="dashboard-header-card">
          <div>
            <h1>{t('dashboard.greeting', { name: [user?.first_name, user?.last_name].filter(Boolean).join(' ') || user?.email || 'User' })}</h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>{t('dashboard.subtitle')}</p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <Link to="/billing" className="theme-toggle" title={t('dashboard.billing', 'Billing')} aria-label={t('dashboard.billing', 'Billing')} style={{ background: 'var(--bg-surface-raised)' }}>
            <CreditCard size={18} />
          </Link>
          <button onClick={() => loadDashboardData()} className="theme-toggle" title={t('dashboard.refresh', 'Refresh')} aria-label={t('dashboard.refresh', 'Refresh')} style={{ background: 'var(--bg-surface-raised)' }}>
            <RefreshCw size={18} />
          </button>
          </div>
        </div>

        {/* Tab Controls */}
        <div className="tab-menu">
          <button 
            className={`tab-btn ${activeTab === 'today' ? 'active' : ''}`}
            onClick={() => setActiveTab('today')}
          >
            <Sparkles size={18} /> {t('dashboard.tabToday')}
          </button>
          <button 
            className={`tab-btn ${activeTab === 'workout' ? 'active' : ''}`}
            onClick={() => setActiveTab('workout')}
          >
            <Dumbbell size={18} /> {t('dashboard.tabWorkout')}
          </button>
          <button 
            className={`tab-btn ${activeTab === 'diet' ? 'active' : ''}`}
            onClick={() => setActiveTab('diet')}
          >
            <Apple size={18} /> {t('dashboard.tabDiet')}
          </button>
          <button className={`tab-btn ${activeTab === 'checkin' ? 'active' : ''}`} onClick={() => setActiveTab('checkin')}>
            <ClipboardCheck size={18} /> {t('dashboard.tabCheckin', 'Check-in')}
            {badges.checkinDue && <span className="tab-dot" aria-label="due" />}
          </button>
          <button className={`tab-btn ${activeTab === 'progress' ? 'active' : ''}`} onClick={() => setActiveTab('progress')}>
            <LineChartIcon size={18} /> {t('dashboard.tabProgress', 'Progress')}
          </button>
          <button className={`tab-btn ${activeTab === 'messages' ? 'active' : ''}`} onClick={() => setActiveTab('messages')}>
            <MessageCircle size={18} /> {t('dashboard.tabMessages', 'Messages')}
            {badges.unread > 0 && <span className="tab-badge">{badges.unread}</span>}
          </button>
          <button 
            className={`tab-btn ${activeTab === 'ai' ? 'active' : ''}`}
            onClick={() => setActiveTab('ai')}
          >
            <Cpu size={18} /> {t('dashboard.tabAI')}
          </button>
        </div>

        {loading ? (
          <div className="dashboard-loading text-center" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '3rem 0' }}>
            <LoadingScreen inline={true} message={t('dashboard.updatingPlans')} />
          </div>
        ) : error ? (
          <div className="message-banner error">{error}</div>
        ) : (
          <div className="tab-content">
            
            {/* TODAY TAB */}
            {activeTab === 'today' && (
              <TodayOverview
                user={user}
                workoutPlan={workoutPlan}
                dietPlan={dietPlan}
                onOpenTab={setActiveTab}
                onReplaceMeal={(meal) => { setSelectedMeal(meal); setReplacerOpen(true); }}
              />
            )}

            {/* WORKOUT TAB */}
            {activeTab === 'workout' && (
              <div className="workout-tab-view">
                {!workoutPlan ? (
                  <div className="empty-state-card">
                    <Dumbbell size={48} />
                    <h3>{t('dashboard.noWorkoutTitle')}</h3>
                    <p>{t('dashboard.noWorkoutDesc')}</p>
                  </div>
                ) : (
                  <div className="workout-plan-grid">
                    <div className="plan-meta-sidebar">
                      <div className="card">
                        <h3>{t('dashboard.activeProgram')}</h3>
                        <div className="line-accent" style={{ margin: '1rem 0' }}></div>
                        <p style={{ fontWeight: 700, fontSize: '1.25rem' }}>{workoutPlan.cycle_name || 'General conditioning'}</p>
                        <div className="meta-list">
                          <div>
                            <span className="meta-label">{t('dashboard.duration')}</span>
                            <span className="meta-val">{workoutPlan.cycle_duration_days || '30'} Days</span>
                          </div>
                          <div>
                            <span className="meta-label">{t('dashboard.sessions')}</span>
                            <span className="meta-val">{workoutPlan.total_sessions || '12'} {t('dashboard.assignedDays')}</span>
                          </div>
                        </div>
                      </div>

                      <div className="card" style={{ marginTop: '1.5rem' }}>
                        <h3>{t('dashboard.recoveryDays')}</h3>
                        <div className="line-accent" style={{ margin: '1rem 0' }}></div>
                        <div className="rest-days-badges">
                          {workoutPlan.rest_days && workoutPlan.rest_days.length > 0 ? (
                            workoutPlan.rest_days.map((d, index) => (
                              <span className="rest-badge" key={index}><Calendar size={14} /> {t('days.' + d, d)}</span>
                            ))
                          ) : (
                            <p style={{ margin: 0, fontSize: '0.9rem' }}>{t('dashboard.noRestDays')}</p>
                          )}
                        </div>
                      </div>

                      <div className="card" style={{ marginTop: '1.5rem' }}>
                        <h3>{t('dashboard.historyTitle')}</h3>
                        <div className="line-accent" style={{ margin: '1rem 0' }}></div>
                        {workoutHistory.length === 0 ? (
                          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                            {t('dashboard.noHistoryDesc')}
                          </p>
                        ) : (
                          <div className="history-list" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxHeight: '350px', overflowY: 'auto', paddingRight: '4px' }}>
                            {workoutHistory.map((item) => (
                              <div key={item.id} className="history-item-card" style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-light)', borderRadius: '12px', padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--accent-blue-light)' }}>
                                    {t('days.' + item.day_name, item.day_name)}
                                  </span>
                                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                    {new Date(item.completed_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                  </span>
                                </div>
                                <div style={{ fontSize: '0.85rem', fontWeight: 650, color: 'var(--text-primary)' }}>
                                  {item.cycle_name}
                                </div>
                                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                    <Timer size={12} style={{ color: 'var(--accent-blue-light)' }} /> {Math.round(item.duration_seconds / 60)} min
                                  </span>
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                    <Flame size={12} style={{ color: '#ef4444' }} /> {item.calories_burned} kcal
                                  </span>
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                    <CheckCircle2 size={12} style={{ color: 'var(--accent-green)' }} /> {item.completed_exercises_count}/{item.total_exercises_count}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="workout-days-container">
                      {weekdays.map((day) => {
                        const exercises = workoutPlan.schedule?.[day] || [];
                        if (exercises.length === 0) return null;

                        return (
                          <div className="card day-workout-card animate-fade-in-up" key={day}>
                            <div className="day-card-header">
                              <h3>{t('days.' + day, day)}</h3>
                              <Link to={`/start-workout?day=${day}`} className="btn btn-primary btn-small">
                                <Play size={14} /> {t('dashboard.startSession')}
                              </Link>
                            </div>
                            <div className="day-exercises-list">
                              {exercises.map((ex, idx) => (
                                <div className="exercise-row-item" key={idx}>
                                  <div>
                                    <span className="ex-title">{ex.exercise_name || 'Exercise'}</span>
                                    {ex.notes && <p className="ex-notes-text">{ex.notes}</p>}
                                  </div>
                                  <div className="ex-stats-row">
                                    <span><strong>{ex.sets || '-'}</strong> {t('dashboard.sets')}</span>
                                    <span>&times;</span>
                                    <span><strong>{ex.reps || '-'}</strong> {t('dashboard.reps')}</span>
                                    {ex.rest_seconds && (
                                      <span className="rest-timer">{t('dashboard.restSeconds', { seconds: ex.rest_seconds })}</span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* DIET TAB */}
            {activeTab === 'diet' && (
              <div className="diet-tab-view">
                {!dietPlan ? (
                  <div className="empty-state-card">
                    <Apple size={48} />
                    <h3>{t('dashboard.noDietTitle')}</h3>
                    <p>{t('dashboard.noDietDesc')}</p>
                  </div>
                ) : (
                  <div className="diet-plan-grid">
                    <div className="diet-summary-card card">
                      <h3>{t('dashboard.nutritionMetrics')}</h3>
                      <div className="line-accent" style={{ margin: '1rem 0' }}></div>
                      <div className="cals-stat">
                        <span className="cals-num">{dietPlan.total_calories || 'N/A'}</span>
                        <span className="cals-lbl">{t('dashboard.calsPerDay')}</span>
                      </div>
                      
                      <div className="macros-breakdown">
                        <div className="macro-bar-item">
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span>{t('dashboard.carbs')}</span>
                            <span>{dietPlan.carbs_percentage || 0}%</span>
                          </div>
                          <div className="macro-progress"><div className="macro-fill carbs" style={{ width: `${dietPlan.carbs_percentage || 0}%` }}></div></div>
                        </div>
                        <div className="macro-bar-item">
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span>{t('dashboard.protein')}</span>
                            <span>{dietPlan.protein_percentage || 0}%</span>
                          </div>
                          <div className="macro-progress"><div className="macro-fill protein" style={{ width: `${dietPlan.protein_percentage || 0}%` }}></div></div>
                        </div>
                        <div className="macro-bar-item">
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span>{t('dashboard.fats')}</span>
                            <span>{dietPlan.fat_percentage || 0}%</span>
                          </div>
                          <div className="macro-progress"><div className="macro-fill fats" style={{ width: `${dietPlan.fat_percentage || 0}%` }}></div></div>
                        </div>
                      </div>
                    </div>

                    <div className="diet-meals-list">
                      <div className="card">
                        <h3 style={{ marginBottom: '1.5rem' }}>{dietPlan.title || t('dashboard.dietPlan')}</h3>
                        {dietPlan.meals && dietPlan.meals.length > 0 ? (
                          dietPlan.meals.map((meal, index) => (
                            <div className="meal-card-item" key={index}>
                              <div className="meal-card-header">
                                <h4>{meal.name || t('dashboard.mealNumber', { number: meal.number })}</h4>
                                <span className="meal-kcal-badge">{meal.calories} kcal</span>
                              </div>
                              {meal.description && <p className="meal-desc-txt">{meal.description}</p>}
                              {meal.ingredients && (
                                <div className="meal-ingredients">
                                  <strong>{t('dashboard.ingredientsLabel')}:</strong>
                                  <p>{meal.ingredients}</p>
                                </div>
                              )}
                              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
                                <button 
                                  onClick={() => {
                                    setSelectedMeal(meal);
                                    setReplacerOpen(true);
                                  }}
                                  className="btn btn-secondary btn-small"
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(59, 130, 246, 0.05)', borderColor: 'rgba(59, 130, 246, 0.2)', color: 'var(--accent-blue-light)' }}
                                >
                                  <Sparkles size={14} /> {t('dashboard.swapMealBtn')}
                                </button>
                              </div>
                            </div>
                          ))
                        ) : (
                          <p>{t('dashboard.noMealsInDiet')}</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* AI TAB */}
            {activeTab === 'checkin' && <CheckInTab onSubmitted={loadBadges} />}
            {activeTab === 'progress' && user?.id && <ProgressView clientId={user.id} />}
            {activeTab === 'messages' && <Chat role="client" onRead={() => setBadges((b) => ({ ...b, unread: 0 }))} />}
            {activeTab === 'ai' && <AiNutritionCoach />}

          </div>
        )}

      </div>

      <style>{`
        .dashboard-page {
          padding: 3rem 0;
        }

        /* Today's Overview Layout Grid */
        .today-grid {
          display: grid;
          grid-template-columns: 1.8fr 1.2fr;
          gap: 2rem;
          margin-top: 1.5rem;
        }

        .today-main-col {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }

        .today-sidebar-col {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }

        /* Glowing play button hover effect */
        .start-workout-btn-glowing:hover {
          transform: translateY(-2px);
          box-shadow: 0 0 35px rgba(212,175,55,0.45) !important;
          background: #e5c158 !important;
        }

        /* Checklist labels and inputs custom styling */
        .habit-item {
          transition: all 0.2s ease;
        }
        .habit-item:hover {
          border-color: rgba(16, 185, 129, 0.3) !important;
          transform: translateX(3px);
        }
        body[dir="rtl"] .habit-item:hover {
          transform: translateX(-3px);
        }

        @media (max-width: 900px) {
          .today-grid {
            grid-template-columns: 1fr;
          }
        }

        .dashboard-header-card {
          background: linear-gradient(145deg, var(--bg-surface), var(--bg-surface-raised));
          border: 1px solid var(--border-light);
          border-radius: var(--radius-lg);
          padding: 2rem 2.5rem;
          margin-bottom: 2.5rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
          box-shadow: var(--shadow-lg);
        }

        @media (max-width: 768px) {
          .dashboard-header-card {
            flex-direction: column;
            text-align: center;
            gap: 1.5rem;
            padding: 1.5rem;
          }
        }

        .tab-menu {
          display: flex;
          gap: 1rem;
          margin-bottom: 2rem;
          border-bottom: 1px solid var(--border-light);
          padding-bottom: 0.5rem;
          overflow-x: auto;
        }

        .tab-btn {
          background: none;
          border: none;
          color: var(--text-secondary);
          font-weight: 700;
          font-size: 1rem;
          padding: 0.75rem 1.5rem;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          border-radius: var(--radius-md);
          transition: all var(--transition-fast);
          white-space: nowrap;
        }

        .tab-btn:hover {
          color: var(--text-primary);
          background: rgba(255, 255, 255, 0.02);
        }

.tab-btn { position: relative; }
        .tab-dot { width: 8px; height: 8px; border-radius: 50%; background: #f59e0b; display: inline-block; box-shadow: 0 0 0 3px rgba(245,158,11,0.25); }
        .tab-badge { min-width: 19px; height: 19px; padding: 0 5px; border-radius: 99px; background: #ef4444; color: #fff; font-size: 0.7rem; font-weight: 800; display: inline-grid; place-items: center; }
        .tab-btn.active {
          color: var(--accent-blue-light);
          background: var(--bg-surface-raised);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05);
        }

        /* Workout Plan Grid */
        .workout-plan-grid {
          display: grid;
          grid-template-columns: 320px 1fr;
          gap: 2rem;
        }

        @media (max-width: 900px) {
          .workout-plan-grid {
            grid-template-columns: 1fr;
          }
        }

        .meta-list {
          display: flex;
          flex-direction: column;
          gap: 1rem;
          margin-top: 1.5rem;
        }

        .meta-list > div {
          display: flex;
          justify-content: space-between;
          border-bottom: 1px solid var(--border-light);
          padding-bottom: 0.5rem;
        }

        .meta-label {
          color: var(--text-muted);
          font-weight: 600;
          font-size: 0.9rem;
        }

        .meta-val {
          font-weight: 700;
          color: var(--text-primary);
        }

        .rest-days-badges {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
        }

        .rest-badge {
          background: var(--bg-primary);
          border: 1px solid var(--border-light);
          padding: 0.4rem 0.8rem;
          border-radius: var(--radius-full);
          font-size: 0.8rem;
          font-weight: 700;
          color: var(--text-secondary);
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
        }

        .workout-days-container {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }

        .day-workout-card {
          padding: 1.5rem 2rem;
        }

        .day-card-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 1px solid var(--border-light);
          padding-bottom: 1rem;
          margin-bottom: 1rem;
        }

        .day-card-header h3 {
          margin: 0;
          color: var(--accent-blue-light);
        }

        .day-exercises-list {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }

        .exercise-row-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 0.75rem 0;
          border-bottom: 1px dashed rgba(255, 255, 255, 0.05);
        }

        .exercise-row-item:last-child {
          border-bottom: none;
        }

        .ex-title {
          font-weight: 700;
          font-size: 1.05rem;
          color: var(--text-primary);
        }

        .ex-notes-text {
          font-size: 0.85rem;
          color: var(--text-muted);
          margin: 0.25rem 0 0 0;
        }

        .ex-stats-row {
          display: flex;
          gap: 0.75rem;
          align-items: center;
          font-size: 0.95rem;
          color: var(--text-secondary);
        }

        .rest-timer {
          background: rgba(59, 130, 246, 0.08);
          color: var(--accent-blue-light);
          padding: 0.2rem 0.5rem;
          border-radius: var(--radius-sm);
          font-size: 0.8rem;
          font-weight: 700;
        }

        /* Diet Tab Grid */
        .diet-plan-grid {
          display: grid;
          grid-template-columns: 350px 1fr;
          gap: 2rem;
        }

        @media (max-width: 900px) {
          .diet-plan-grid {
            grid-template-columns: 1fr;
          }
        }

        .cals-stat {
          display: flex;
          flex-direction: column;
          align-items: center;
          margin-bottom: 2rem;
        }

        .cals-num {
          font-size: 3.5rem;
          font-weight: 900;
          color: var(--accent-blue-light);
          line-height: 1;
        }

        .cals-lbl {
          color: var(--text-muted);
          font-weight: 600;
          margin-top: 0.25rem;
          text-transform: uppercase;
          font-size: 0.85rem;
          letter-spacing: 0.05em;
        }

        .macros-breakdown {
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
        }

        .macro-bar-item {
          font-size: 0.9rem;
          font-weight: 600;
          color: var(--text-secondary);
        }

        .macro-progress {
          background: var(--bg-primary);
          height: 8px;
          border-radius: var(--radius-full);
          overflow: hidden;
          margin-top: 0.4rem;
        }

        .macro-fill {
          height: 100%;
          border-radius: var(--radius-full);
        }

        .macro-fill.carbs { background: #fbbf24; }
        .macro-fill.protein { background: var(--accent-blue-light); }
        .macro-fill.fats { background: var(--danger); }

        .meal-card-item {
          background: var(--bg-surface-raised);
          border: 1px solid var(--border-light);
          border-radius: var(--radius-md);
          padding: 1.5rem;
          margin-bottom: 1.5rem;
        }

        .meal-card-item:last-child {
          margin-bottom: 0;
        }

        .meal-card-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 0.75rem;
        }

        .meal-card-header h4 {
          margin: 0;
          font-size: 1.2rem;
        }

        .meal-kcal-badge {
          background: rgba(16, 185, 129, 0.08);
          color: var(--accent-green);
          padding: 0.25rem 0.75rem;
          border-radius: var(--radius-full);
          font-size: 0.8rem;
          font-weight: 700;
        }

        .meal-desc-txt {
          font-size: 0.95rem;
          color: var(--text-secondary);
          margin-bottom: 1rem;
        }

        .meal-ingredients {
          border-top: 1px solid var(--border-light);
          padding-top: 0.75rem;
          font-size: 0.85rem;
          color: var(--text-muted);
        }

        .meal-ingredients p {
          margin: 0.25rem 0 0 0;
          font-size: 0.85rem;
        }

        /* AI Meal Coach Styles */
        .ai-tab-view {
          padding: 2.5rem;
        }

        @media (max-width: 480px) {
          .ai-tab-view {
            padding: 1.25rem 1rem;
          }
        }

        .ai-tab-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 1px solid var(--border-light);
          padding-bottom: 1.5rem;
          margin-bottom: 2rem;
          flex-wrap: wrap;
          gap: 1.5rem;
        }

        @media (max-width: 600px) {
          .ai-tab-header {
            flex-direction: column;
            text-align: center;
            align-items: center;
          }
        }

        .ai-sub-tabs {
          display: flex;
          gap: 0.5rem;
          background: var(--bg-primary);
          padding: 0.25rem;
          border-radius: var(--radius-md);
          border: 1px solid var(--border-light);
        }

        .ai-sub-tab {
          background: none;
          border: none;
          color: var(--text-secondary);
          padding: 0.5rem 1rem;
          font-weight: 700;
          font-size: 0.85rem;
          border-radius: var(--radius-sm);
          cursor: pointer;
          transition: all var(--transition-fast);
        }

        .ai-sub-tab.active {
          background: var(--accent-blue);
          color: #ffffff;
        }

        .ai-grid {
          display: grid;
          grid-template-columns: 320px 1fr;
          gap: 2.5rem;
          align-items: start;
        }

        @media (max-width: 900px) {
          .ai-grid {
            grid-template-columns: 1fr;
          }
        }

        .ai-result-col.full-width {
          grid-column: span 2;
        }

        @media (max-width: 900px) {
          .ai-result-col.full-width {
            grid-column: span 1;
          }
        }

        .ai-waiting-box,
        .ai-loading-box {
          height: 320px;
          border: 2px dashed var(--border-light);
          border-radius: var(--radius-lg);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          color: var(--text-muted);
          padding: 2rem;
          text-align: center;
        }

        .ai-loading-box .icon {
          color: var(--accent-blue-light);
          margin-bottom: 1rem;
        }

        /* AI Premium Loader Overlay Styling */
        .ai-premium-loader {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 3rem 2rem;
          text-align: center;
          background: rgba(15, 23, 42, 0.45);
          border: 1px solid var(--border-light);
          border-radius: var(--radius-lg);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          height: 100%;
          min-height: 320px;
        }

        .loader-ring-wrapper {
          position: relative;
          width: 80px;
          height: 80px;
          margin-bottom: 1.5rem;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .loader-ring-spin {
          position: absolute;
          inset: 0;
          border: 3px solid transparent;
          border-top-color: var(--accent-blue-light);
          border-bottom-color: var(--accent-blue-light);
          border-radius: 50%;
          animation: spin 1.2s cubic-bezier(0.5, 0, 0.5, 1) infinite;
        }

        .loader-ring-inner {
          position: absolute;
          inset: 10px;
          border: 2px solid transparent;
          border-left-color: var(--accent-green);
          border-right-color: var(--accent-green);
          border-radius: 50%;
          animation: spin-reverse 1s linear infinite;
        }

        .loader-icon-cpu {
          color: var(--accent-blue-light);
          z-index: 5;
        }

        .loader-bar-progress {
          width: 150px;
          height: 4px;
          background: rgba(255, 255, 255, 0.08);
          border-radius: 2px;
          margin-bottom: 1rem;
          overflow: hidden;
          position: relative;
        }

        .loader-bar-fill {
          position: absolute;
          height: 100%;
          width: 60%;
          background: linear-gradient(90deg, var(--accent-blue-light), var(--accent-green));
          border-radius: 2px;
          animation: progressDrift 1.8s ease-in-out infinite;
        }

        .loader-heading {
          font-size: 1.1rem;
          font-weight: 750;
          color: #fff;
          margin: 0 0 6px 0;
          letter-spacing: -0.01em;
        }

        .loader-subtext {
          font-size: 0.85rem;
          color: var(--text-secondary);
          margin: 0;
        }

        @keyframes progressDrift {
          0% { left: -60%; }
          100% { left: 100%; }
        }

        @keyframes spin-reverse {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(-360deg); }
        }

        .ai-result-display {
          background: var(--bg-surface-raised);
          border: 1px solid var(--border-light);
          border-radius: var(--radius-lg);
          padding: 2rem;
          box-shadow: var(--shadow-lg);
        }

        .recipe-detail-section {
          margin-top: 1.5rem;
          border-bottom: 1px solid var(--border-light);
          padding-bottom: 1.25rem;
        }

        .recipe-detail-section p {
          margin: 0.5rem 0 0 0;
          font-size: 0.95rem;
          line-height: 1.6;
        }

        .recipe-macros-badges {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          margin-top: 1.5rem;
        }

        .recipe-macros-badges > span {
          background: var(--bg-primary);
          border: 1px solid var(--border-light);
          padding: 0.5rem 1rem;
          border-radius: var(--radius-md);
          font-size: 0.9rem;
          color: var(--text-secondary);
        }

        .alt-item-card {
          background: var(--bg-primary);
          border: 1px solid var(--border-light);
          border-radius: var(--radius-md);
          padding: 1rem;
          margin-bottom: 1rem;
        }

        .alt-macros {
          display: flex;
          gap: 1rem;
          font-size: 0.8rem;
          font-weight: 700;
          color: var(--text-muted);
          margin-top: 0.5rem;
        }

        .saved-recipes-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 1.5rem;
        }

        .recipe-saved-card {
          padding: 1.5rem;
        }

        .empty-state-card {
          text-align: center;
          padding: 4rem 2rem;
          background: var(--bg-surface);
          border-radius: var(--radius-lg);
          border: 1px solid var(--border-light);
          color: var(--text-muted);
          max-width: 600px;
          margin: 0 auto;
        }

        .empty-state-card h3 {
          margin-top: 1rem;
        }
      `}</style>

      {replacerOpen && selectedMeal && (
        <MealReplacerModal 
          meal={selectedMeal} 
          onClose={() => {
            setReplacerOpen(false);
            setSelectedMeal(null);
          }} 
        />
      )}
    </section>
  );
};

export default ClientDashboard;
