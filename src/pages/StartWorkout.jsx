import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { 
  ChevronLeft, ChevronRight, Play, Pause, Check, 
  RotateCcw, Award, Flame, Timer, Sparkles, CheckCircle2,
  BookOpen, Volume2, VolumeX, AlertTriangle, ArrowLeft, Trophy, History
} from 'lucide-react';
import api, { workoutService } from '../services/api';
import VideoPlayer from '../components/VideoPlayer';
import '../components/ai/ai-coach.css';
import '../components/coaching/coaching.css';
import { useTranslation } from 'react-i18next';

// Premium Skeleton Loader mimicking the actual split player layout
const SkeletonLoader = () => {
  const { t } = useTranslation();
  return (
    <div className="skeleton-container">
      <div className="skeleton-header">
        <div className="skeleton-bar shimmer" style={{ width: '180px', height: '24px', borderRadius: '4px' }}></div>
        <div className="skeleton-bar shimmer" style={{ width: '120px', height: '36px', borderRadius: '20px' }}></div>
      </div>
      <div className="skeleton-progress-bar shimmer"></div>
      <div className="skeleton-split">
        <div className="skeleton-left">
          <div className="skeleton-video shimmer"></div>
          <div className="skeleton-card shimmer" style={{ height: '140px' }}></div>
        </div>
        <div className="skeleton-right">
          <div className="skeleton-bar shimmer" style={{ width: '70%', height: '32px', marginBottom: '24px', borderRadius: '6px' }}></div>
          <div className="skeleton-stats-grid">
            <div className="skeleton-stat-card shimmer"></div>
            <div className="skeleton-stat-card shimmer"></div>
            <div className="skeleton-stat-card shimmer"></div>
          </div>
          <div className="skeleton-sets-list">
            <div className="skeleton-set-row shimmer"></div>
            <div className="skeleton-set-row shimmer"></div>
            <div className="skeleton-set-row shimmer"></div>
          </div>
          <div className="skeleton-button-row">
            <div className="skeleton-bar shimmer" style={{ width: '100%', height: '48px', borderRadius: '24px' }}></div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default function StartWorkout() {
  const [searchParams, setSearchParams] = useSearchParams();
  const day = searchParams.get('day') || new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  // Screen Stages: 'intro', 'player', 'completed'
  const [stage, setStage] = useState('intro');

  // Loading & Error states
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Plan details
  const [fullPlan, setFullPlan] = useState(null);
  const [planId, setPlanId] = useState(null);
  const [planName, setPlanName] = useState('');
  const [exercises, setExercises] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Active workout timers
  const [workoutSeconds, setWorkoutSeconds] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Rest Timer states
  const [restSeconds, setRestSeconds] = useState(30);
  const [restMax, setRestMax] = useState(30);
  const [isResting, setIsResting] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Logged sets per exercise index: [{ weight, reps, done }]
  const [logs, setLogs] = useState({});
  const [lastSets, setLastSets] = useState({});   // previous session per exercise name
  const [library, setLibrary] = useState({});     // exercise library match per name (video, cues)
  const [prs, setPrs] = useState([]);
  const [saveState, setSaveState] = useState('idle'); // idle | saving | saved | failed
  const completedSets = (logs[currentIndex] || []).map((x) => x.done);

  // Refs for timers
  const workoutIntervalRef = useRef(null);
  const restIntervalRef = useRef(null);

  // Keep footer hidden during active workout, but restore on unmount
  useEffect(() => {
    const footer = document.querySelector('.footer');
    if (footer) footer.style.display = 'none';

    return () => {
      if (footer) footer.style.display = 'block';
      // Clear all timers on unmount
      clearInterval(workoutIntervalRef.current);
      clearInterval(restIntervalRef.current);
    };
  }, []);

  // Fetch workout plan
  useEffect(() => {
    loadWorkout();
  }, [day]);

  // Workout duration timer tick
  useEffect(() => {
    if (stage === 'player' && !isPaused && !isResting) {
      workoutIntervalRef.current = setInterval(() => {
        setWorkoutSeconds(s => s + 1);
      }, 1000);
    } else {
      clearInterval(workoutIntervalRef.current);
    }
    return () => clearInterval(workoutIntervalRef.current);
  }, [stage, isPaused, isResting]);

  // Rest timer tick
  useEffect(() => {
    if (isResting && restSeconds > 0) {
      restIntervalRef.current = setInterval(() => {
        setRestSeconds(s => s - 1);
      }, 1000);
    } else if (isResting && restSeconds === 0) {
      clearInterval(restIntervalRef.current);
      playRestEndBeep();
      handleRestComplete();
    }
    return () => clearInterval(restIntervalRef.current);
  }, [isResting, restSeconds]);

  // Prepare the set rows for the current exercise (pre-filled from last session)
  useEffect(() => {
    const ex = exercises[currentIndex];
    if (!ex || logs[currentIndex]) return;
    const count = Math.min(12, parseInt(ex.sets, 10) || 3);
    const prev = lastSets[ex.exercise_name]?.sets || [];
    const target = parseInt(ex.reps, 10);
    setLogs((l) => ({
      ...l,
      [currentIndex]: Array.from({ length: count }, (_, i) => ({
        weight: prev[i]?.weight ?? prev[prev.length - 1]?.weight ?? '',
        reps: Number.isFinite(target) ? String(target) : (prev[i]?.reps ? String(prev[i].reps) : ''),
        done: false
      }))
    }));
  }, [currentIndex, exercises, lastSets]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadWorkout = async () => {
    try {
      setLoading(true);
      setError('');
      setFullPlan(null);
      
      const response = await workoutService.getMyWorkout();
      if (response.data && response.data.success) {
        const plan = response.data.data;
        if (!plan || !plan.schedule) {
          setError(t('dashboard.noWorkoutDesc'));
          return;
        }

        setFullPlan(plan);
        setPlanId(plan.id);
        setPlanName(plan.cycle_name || 'Personal Plan');
        
        const dayExercises = plan.schedule[day] || [];
        setExercises(dayExercises);
        // "Last time" numbers and exercise library (video + cues); both optional
        const names = [...new Set(dayExercises.map((e) => e.exercise_name).filter(Boolean))].join('|');
        if (names) {
          api.get('/api/training/last', { params: { names } }).then((r) => setLastSets(r.data.last || {})).catch(() => {});
          api.get('/api/exercises/lookup', { params: { names } }).then((r) => setLibrary(r.data.matches || {})).catch(() => {});
        }
      }
    } catch (err) {
      console.error('Error fetching player workout:', err);
      setError(err.response?.data?.message || 'Failed to fetch workout plan. Please try again.');
    } finally {
      // Simulate slight delay for beautiful skeleton loader visibility
      setTimeout(() => {
        setLoading(false);
      }, 600);
    }
  };

  const playRestEndBeep = () => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      
      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, audioCtx.currentTime); // A5 note
      gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
      
      osc.start();
      osc.stop(audioCtx.currentTime + 0.35);
    } catch (e) {
      console.warn('Audio synthesis failed:', e);
    }
  };

  const handleStartWorkout = () => {
    setStage('player');
    setWorkoutSeconds(0);
    setIsPaused(false);
  };

  const updateSet = (setIdx, patch) => {
    setLogs((l) => {
      const rows = [...(l[currentIndex] || [])];
      rows[setIdx] = { ...rows[setIdx], ...patch };
      return { ...l, [currentIndex]: rows };
    });
  };

  const handleToggleSet = (setIdx) => {
    const row = logs[currentIndex]?.[setIdx];
    if (!row) return;
    if (!row.done && !(parseInt(row.reps, 10) > 0)) {
      updateSet(setIdx, { reps: String(parseInt(exercises[currentIndex]?.reps, 10) || 10), done: true });
      return;
    }
    updateSet(setIdx, { done: !row.done });
  };

  const handleCompleteExercise = async () => {
    const ex = exercises[currentIndex];
    
    // Optimistically make individual exercise log request in database
    try {
      const completedSetsCount = completedSets.filter(Boolean).length;
      await workoutService.completeExercise(ex.id, {
        completedSets: completedSetsCount || parseInt(ex.sets) || 3,
        completedReps: parseInt(ex.reps) || 12,
        notes: `Completed during session on ${new Date().toLocaleDateString()}`
      });
    } catch (err) {
      console.warn('Failed to record individual exercise completion:', err);
    }

    // Trigger Rest Timer
    const restDuration = ex.rest_seconds || 45;
    setRestMax(restDuration);
    setRestSeconds(restDuration);
    setIsResting(true);
  };

  const handleRestComplete = () => {
    setIsResting(false);
    
    // Auto-advance to next exercise
    if (currentIndex < exercises.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      // Last exercise finished! Go to completion screen
      handleFinishWorkout();
    }
  };

  const handleSkipRest = () => {
    handleRestComplete();
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
    }
  };

  const handleNext = () => {
    if (currentIndex < exercises.length - 1) {
      setCurrentIndex(prev => prev + 1);
    }
  };

  const handleFinishWorkout = async () => {
    setIsResting(false);
    clearInterval(workoutIntervalRef.current);
    clearInterval(restIntervalRef.current);
    
    setStage('completed');

    // Save the session with every logged set (weight x reps)
    const sets = [];
    Object.entries(logs).forEach(([idx, rows]) => {
      const ex = exercises[idx];
      if (!ex) return;
      rows.forEach((r, i) => {
        const reps = parseInt(r.reps, 10);
        if (r.done && reps > 0) sets.push({ exerciseId: ex.id, exerciseName: ex.exercise_name, setNumber: i + 1, weight: parseFloat(r.weight) || 0, reps });
      });
    });
    const doneExercises = new Set(sets.map((x) => x.exerciseName)).size;
    setSaveState('saving');
    try {
      const r = await api.post('/api/training/sessions', {
        workoutPlanId: planId,
        dayName: day,
        durationSeconds: workoutSeconds,
        caloriesBurned: calculateCalories(),
        completedExercisesCount: doneExercises || exercises.length,
        totalExercisesCount: exercises.length,
        sets
      });
      setPrs(r.data.prs || []);
      setSaveState('saved');
    } catch (err) {
      console.warn('Error saving workout session:', err);
      setSaveState('failed');
    }
  };

  const calculateCalories = () => {
    const minutes = workoutSeconds / 60;
    return Math.max(15, Math.round(minutes * 8.5));
  };

  const formatTime = (totalSecs) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const formatTextTime = (totalSecs) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    if (mins === 0) return `${secs} ${t('player.seconds') || 'sec'}`;
    return `${mins} ${t('player.minutes') || 'min'} ${secs} ${t('player.seconds') || 'sec'}`;
  };

  const isRtl = i18n.language === 'ar';
  const coachName = isRtl ? 'كابتن أحمد هاشم' : 'Captain Ahmed Hashem';

  // UI calculations
  const progressPercent = exercises.length > 0 ? Math.round(((currentIndex) / exercises.length) * 100) : 0;
  const restPercent = restMax > 0 ? (restSeconds / restMax) * 100 : 0;
  const allSetsCompleted = completedSets.length > 0 && completedSets.every(Boolean);

  if (loading) {
    return (
      <div className="start-workout-page-wrapper loading-state">
        <SkeletonLoader />
      </div>
    );
  }

  if (error) {
    return (
      <div className="start-workout-page-wrapper error-state">
        <div className="error-card card animate-fade-in-up">
          <AlertTriangle size={64} className="danger-icon" />
          <h2>{t('player.loadingIssue')}</h2>
          <p>{error}</p>
          <div className="error-actions">
            <button className="btn btn-primary" onClick={loadWorkout}>
              <RotateCcw size={16} /> {t('player.retry') || 'Retry'}
            </button>
            <button className="btn btn-secondary" onClick={() => navigate('/client-dashboard')}>
              <ArrowLeft size={16} className="rtl-flip" /> {t('player.returnDashboard')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentExercise = exercises[currentIndex];

  return (
    <div className="start-workout-page-wrapper">
      
      {/* 0. REST DAY VIEW (Rendered if exercises is empty but plan exists) */}
      {exercises.length === 0 && fullPlan && (
        <div className="rest-day-container">
          <div className="glow-bubble gb-1" />
          <div className="glow-bubble gb-2" />

          <div className="rest-day-content card animate-fade-in-up">
            <span className="badge-pill">
              {t('days.' + day, day)} • {t('dashboard.recoveryDays')}
            </span>
            <h1 className="main-title">
              {t('player.greatWork') || 'Time to Recover!'}
            </h1>
            <p className="subtitle">
              {t('dashboard.noWorkoutAssignedToday')}
            </p>

            {/* Active Days Selector */}
            <div className="schedule-selector">
              <h3>{t('coach.selectActiveDays')}</h3>
              
              <div className="schedule-grid">
                {Object.keys(fullPlan.schedule)
                  .filter(d => fullPlan.schedule[d] && fullPlan.schedule[d].length > 0)
                  .map((d) => (
                    <button
                      key={d}
                      onClick={() => setSearchParams({ day: d })}
                      className="day-select-btn"
                    >
                      <div className="day-name">
                        <Play size={16} className="play-icon rtl-flip" fill="currentColor" />
                        <strong>{t('days.' + d, d)}</strong>
                      </div>
                      <span className="drills-count">
                        {fullPlan.schedule[d].length} {t('player.drillsDone')}
                      </span>
                    </button>
                  ))}
              </div>
            </div>

            <button 
              onClick={() => navigate('/client-dashboard')}
              className="btn btn-secondary btn-large"
            >
              <ArrowLeft size={16} className="rtl-flip" /> {t('player.returnDashboard')}
            </button>
          </div>
        </div>
      )}

      {/* 1. INTRO STAGE VIEW */}
      {stage === 'intro' && exercises.length > 0 && (
        <div className="intro-container">
          <div className="glow-bubble gb-1" />
          <div className="glow-bubble gb-2" />

          <div className="intro-content card animate-fade-in-up">
            <span className="badge-pill">
              {t('player.focusTitle', { day: t('days.' + day, day) })}
            </span>
            <h1 className="main-title">{planName}</h1>
            <p className="subtitle">{t('player.getReady', { count: exercises.length })}</p>
            
            {/* Meta Info */}
            <div className="workout-meta-row">
              <div className="meta-item">
                <span className="meta-label">{t('common.coach') || 'Coach'}</span>
                <span className="meta-value">{coachName}</span>
              </div>
              <div className="meta-divider"></div>
              <div className="meta-item">
                <span className="meta-label">{t('dashboard.duration') || 'Est. Duration'}</span>
                <span className="meta-value">~{exercises.length * 8} {t('player.minutes')}</span>
              </div>
            </div>

            {/* Exercise List Preview Card */}
            <div className="outline-card">
              <h3>{t('player.outlineTitle')}</h3>
              <div className="outline-list">
                {exercises.map((ex, idx) => (
                  <div key={idx} className="outline-item">
                    <div className="outline-item-left">
                      <span className="index-circle">{idx + 1}</span>
                      <strong className="drill-name">{ex.exercise_name}</strong>
                    </div>
                    <span className="outline-item-right">
                      {ex.sets} {t('dashboard.sets')} × {ex.reps} {t('dashboard.reps')}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Start Button triggers active stage */}
            <div className="intro-actions">
              <button 
                onClick={handleStartWorkout}
                className="btn btn-primary btn-large start-btn"
              >
                <span>{t('player.startWorkout')}</span>
                <Play size={18} fill="currentColor" className="rtl-flip" />
              </button>
              <button 
                onClick={() => navigate('/client-dashboard')}
                className="btn btn-secondary btn-large"
              >
                {t('player.back')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. ACTIVE FULLSCREEN PLAYER Stage */}
      {stage === 'player' && exercises.length > 0 && (
        <div className="player-container">
          
          {/* Header Panel */}
          <header className="player-header">
            <div className="header-left">
              <button 
                className="btn-back-arrow"
                onClick={() => {
                  const c = window.confirm(t('player.exitSessionPrompt'));
                  if (c) navigate('/client-dashboard');
                }}
                aria-label="Exit Session"
              >
                <ArrowLeft size={20} className="rtl-flip" />
              </button>
              <div>
                <h2>{t('player.sessionWorkout', { day: t('days.' + day, day) })}</h2>
                <span className="header-plan-subtitle">{planName} • {coachName}</span>
              </div>
            </div>

            {/* Session Timer & Pause Button */}
            <div className="header-right">
              <div className="session-timer-badge">
                <Timer size={16} />
                <span className="timer-text">{formatTime(workoutSeconds)}</span>
              </div>
              <button 
                onClick={() => setIsPaused(!isPaused)}
                className="btn-pause-toggle"
                title={isPaused ? 'Resume' : 'Pause'}
              >
                {isPaused ? <Play size={16} fill="currentColor" /> : <Pause size={16} />}
              </button>
            </div>
          </header>

          {/* Top Progress Bar */}
          <div className="top-progress-track">
            <div 
              className="top-progress-fill" 
              style={{ width: `${progressPercent}%` }} 
            />
          </div>

          {/* Player split contents */}
          <div className="player-split">
            
            {/* Left Side: Video player and instructions */}
            <div className="player-left">
              <div className="video-player-frame">
                <VideoPlayer videoUrl={currentExercise?.video_url || library[currentExercise?.exercise_name]?.video_url} />
              </div>

              {/* Instructions drawer */}
              <div className="card instructions-card">
                <h4>
                  <BookOpen size={16} /> 
                  <span>{t('player.exerciseDescription')}</span>
                </h4>
                <p>
                  {currentExercise?.notes
                    || (isRtl ? library[currentExercise?.exercise_name]?.cues_ar : library[currentExercise?.exercise_name]?.cues_en)
                    || library[currentExercise?.exercise_name]?.cues_en
                    || t('player.defaultCue', 'Control the lowering phase, pause briefly at the hardest point and keep breathing steadily.')}
                </p>
              </div>
            </div>

            {/* Right Side: Exercise parameter parameters & set checklists */}
            <div className="player-right">
              <div className="exercise-info-section">
                
                {/* Header info */}
                <div className="exercise-header">
                  <span className="exercise-progress-badge">
                    {t('player.exerciseProgress', { current: currentIndex + 1, total: exercises.length })}
                  </span>
                  <h1 className="exercise-name">{currentExercise?.exercise_name}</h1>
                  
                  {/* Dynamic stats cards */}
                  <div className="exercise-stats-cards">
                    <div className="stat-card">
                      <span className="stat-label">{t('player.setsGoal')}</span>
                      <span className="stat-value">{currentExercise?.sets || '3'}</span>
                    </div>
                    <div className="stat-card">
                      <span className="stat-label">{t('player.repsTarget')}</span>
                      <span className="stat-value">{currentExercise?.reps || '12'}</span>
                    </div>
                    <div className="stat-card">
                      <span className="stat-label">{t('player.targetRest')}</span>
                      <span className="stat-value">{currentExercise?.rest_seconds ? `${currentExercise.rest_seconds}s` : '45s'}</span>
                    </div>
                  </div>
                </div>

                {/* Interactive sets checkbox list */}
                <div className="sets-tracker-box">
                  <h4>{t('player.trackSets')}</h4>
                  
                  {lastSets[currentExercise?.exercise_name] && (
                    <div className="co-last" style={{ marginBottom: '0.6rem' }}>
                      <History size={14} />
                      <span>{isRtl ? 'المرة السابقة' : 'Last time'}:</span>
                      {lastSets[currentExercise.exercise_name].sets.map((p, i) => (
                        <span key={i} className="co-chip neutral">{p.weight > 0 ? `${p.weight}×${p.reps}` : `${p.reps}`}</span>
                      ))}
                    </div>
                  )}
                  <div className="co-set-head" aria-hidden="true">
                    <span>{isRtl ? 'مجموعة' : 'Set'}</span><span>{isRtl ? 'الوزن (كجم)' : 'Weight (kg)'}</span><span>{isRtl ? 'العدات' : 'Reps'}</span><span>✓</span>
                  </div>
                  <div className="co-sets">
                    {(logs[currentIndex] || []).map((row, sIdx) => (
                      <div key={sIdx} className={`co-set ${row.done ? 'done' : ''}`}>
                        <span className="n">{sIdx + 1}<small>{currentExercise?.reps ? `× ${currentExercise.reps}` : ''}</small></span>
                        <input type="number" inputMode="decimal" step="0.5" min="0" max="700" placeholder="0" value={row.weight}
                          aria-label={`${isRtl ? 'وزن المجموعة' : 'Set weight'} ${sIdx + 1}`}
                          onChange={(e) => updateSet(sIdx, { weight: e.target.value })} />
                        <input type="number" inputMode="numeric" min="1" max="100" placeholder={String(currentExercise?.reps || '')} value={row.reps}
                          aria-label={`${isRtl ? 'عدات المجموعة' : 'Set reps'} ${sIdx + 1}`}
                          onChange={(e) => updateSet(sIdx, { reps: e.target.value })} />
                        <button type="button" className="tick" onClick={() => handleToggleSet(sIdx)} aria-pressed={row.done} aria-label={`${isRtl ? 'تم' : 'Done'} ${sIdx + 1}`}>
                          <Check size={18} strokeWidth={3} />
                        </button>
                      </div>
                    ))}
                  </div>
                  <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" style={{ marginTop: '0.5rem' }}
                    onClick={() => setLogs((l) => ({ ...l, [currentIndex]: [...(l[currentIndex] || []), { ...((l[currentIndex] || []).at(-1) || { weight: '', reps: '' }), done: false }] }))}>
                    + {isRtl ? 'أضف مجموعة' : 'Add set'}
                  </button>
                </div>
              </div>

              {/* Player footer buttons panel */}
              <div className="player-actions-panel">
                <button 
                  onClick={handleCompleteExercise}
                  className={`btn btn-full complete-btn ${allSetsCompleted ? 'completed-pulse' : 'secondary-btn-accent'}`}
                >
                  <CheckCircle2 size={18} /> 
                  <span>{t('player.completeExercise')}</span>
                </button>

                <div className="nav-navigation-row">
                  <button 
                    className="btn btn-secondary flex-1" 
                    onClick={handlePrev}
                    disabled={currentIndex === 0}
                  >
                    <ChevronLeft size={16} className="rtl-flip" /> <span>{t('player.prev')}</span>
                  </button>
                  
                  {currentIndex < exercises.length - 1 ? (
                    <button 
                      className="btn btn-secondary flex-1" 
                      onClick={handleNext}
                    >
                      <span>{t('player.skip')}</span> <ChevronRight size={16} className="rtl-flip" />
                    </button>
                  ) : (
                    <button 
                      className="btn btn-primary flex-1 finish-workout-btn" 
                      onClick={handleFinishWorkout}
                    >
                      {t('player.completeSession')}
                    </button>
                  )}
                </div>
              </div>

            </div>

          </div>

          {/* Frozen Pause Overlay */}
          {isPaused && (
            <div className="fullscreen-overlay pause-overlay">
              <div className="overlay-box card animate-fade-in-up">
                <h1>{t('player.workoutPaused')}</h1>
                <p>{t('player.timerFrozen')}</p>
                <button 
                  onClick={() => setIsPaused(false)}
                  className="btn btn-primary btn-large"
                >
                  <span>{t('player.resumeTraining')}</span> 
                  <Play size={16} fill="currentColor" className="rtl-flip" />
                </button>
              </div>
            </div>
          )}

          {/* Rest Countdown Overlay */}
          {isResting && (
            <div className="fullscreen-overlay rest-overlay">
              <div className="glow-bubble gb-1" />
              
              <div className="overlay-box rest-box animate-fade-in-up">
                <span className="rest-success-tag">{t('player.greatWork')}</span>
                <h2>{t('player.restTimerTitle')}</h2>
                
                {/* Circular Rest Gauge */}
                <div 
                  className="rest-timer-radial" 
                  style={{ 
                    background: `conic-gradient(var(--accent-green) ${restPercent}%, rgba(255,255,255,0.04) ${restPercent}%)`
                  }}
                >
                  <div className="radial-inner">
                    <span className="countdown-number">{restSeconds}</span>
                    <span className="countdown-label">{t('player.secondsLeft')}</span>
                  </div>
                </div>

                <div className="rest-actions">
                  <button 
                    onClick={handleSkipRest}
                    className="btn btn-secondary btn-large"
                  >
                    {t('player.skipRest')}
                  </button>
                  <button
                    onClick={() => setSoundEnabled(!soundEnabled)}
                    className="btn-sound-toggle"
                    aria-label="Toggle Sound"
                  >
                    {soundEnabled ? <Volume2 size={22} /> : <VolumeX size={22} />}
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      )}

      {/* Stage Completed View - trophy and confetti */}
      {stage === 'completed' && (
        <div className="completed-container">
          
          {/* CONFETTI SHOWER ANIMATION */}
          <div className="confetti-container">
            {Array.from({ length: 50 }).map((_, i) => {
              const leftVal = Math.random() * 100;
              const delay = Math.random() * 4;
              const size = Math.random() * 8 + 6;
              const duration = Math.random() * 2.5 + 2;
              const colors = ['#2563eb', '#3b82f6', '#10b981', '#fbbf24', '#f59e0b', '#ec4899', '#a855f7'];
              const randomColor = colors[Math.floor(Math.random() * colors.length)];
              
              return (
                <div 
                  key={i} 
                  className="confetti-piece"
                  style={{
                    left: `${leftVal}%`,
                    animationDelay: `${delay}s`,
                    width: `${size}px`,
                    height: `${size}px`,
                    background: randomColor,
                    animationDuration: `${duration}s`
                  }}
                />
              );
            })}
          </div>

          <div className="glow-bubble gb-1" />
          <div className="glow-bubble gb-2" />

          <div className="completed-content card animate-fade-in-up">
            
            {/* Animated Trophy badge */}
            <div className="trophy-badge">
              <Award size={48} />
            </div>

            <h1>{t('player.completedTitle')}</h1>
            <p className="subtitle">{t('player.completedSubtitle')}</p>

            {/* Performance stats */}
            <div className="stats-box">
              <div className="stats-grid">
                <div className="stat-item">
                  <Timer size={24} className="stat-icon blue" />
                  <span className="stat-label">{t('player.durationLogged')}</span>
                  <span className="stat-value">{formatTextTime(workoutSeconds)}</span>
                </div>
                <div className="stat-item">
                  <Flame size={24} className="stat-icon red" />
                  <span className="stat-label">{t('player.estBurn')}</span>
                  <span className="stat-value">{calculateCalories()} kcal</span>
                </div>
                <div className="stat-item">
                  <Sparkles size={24} className="stat-icon green" />
                  <span className="stat-label">{t('player.drillsDone')}</span>
                  <span className="stat-value">{exercises.length} / {exercises.length}</span>
                </div>
              </div>
            </div>

            {prs.length > 0 && (
              <div className="co-pr-list">
                <strong style={{ textAlign: 'start' }}>🏆 {isRtl ? 'أرقام قياسية جديدة!' : 'New personal records!'}</strong>
                {prs.map((p) => (
                  <div key={p.exercise} className="co-pr"><Trophy size={18} /><span><b>{p.exercise}</b> — {p.weight > 0 ? `${p.weight} kg × ${p.reps}` : `${p.reps} ${isRtl ? 'عدة' : 'reps'}`}</span></div>
                ))}
              </div>
            )}
            <p className="history-info-msg">
              {saveState === 'saving' ? (isRtl ? 'جارِ حفظ تمرينك…' : 'Saving your workout…')
                : saveState === 'failed' ? (isRtl ? '⚠️ لم يتم حفظ التمرين. تحقق من الاتصال.' : '⚠️ Workout not saved. Check your connection.')
                : (t('player.logSuccessMsg') || 'Your progress has been successfully logged in your history!')}
            </p>
            {saveState === 'failed' && (
              <button type="button" className="btn btn-secondary btn-full" style={{ marginBottom: '0.75rem' }} onClick={handleFinishWorkout}>{isRtl ? 'إعادة المحاولة' : 'Try again'}</button>
            )}

            <button 
              onClick={() => navigate('/client-dashboard')}
              className="btn btn-primary btn-large btn-full"
            >
              {t('player.returnDashboard')}
            </button>

          </div>
        </div>
      )}

      {/* Embedded Animations and Confetti CSS Styles */}
      <style>{`
        /* RTL flips */
        [dir="rtl"] .rtl-flip {
          transform: scaleX(-1) !important;
        }

        .start-workout-page-wrapper {
          background-color: var(--bg-primary);
          color: var(--text-primary);
          min-height: calc(100vh - 80px);
          font-family: var(--font-family-base);
          display: flex;
          flex-direction: column;
        }

        .start-workout-page-wrapper.loading-state,
        .start-workout-page-wrapper.error-state {
          justify-content: center;
          align-items: center;
          padding: 24px;
        }

        .error-card {
          max-width: 500px;
          width: 100%;
          text-align: center;
          padding: 40px 32px;
          display: flex;
          flex-direction: column;
          align-items: center;
          border-color: rgba(239, 68, 68, 0.2);
          box-shadow: var(--card-shadow);
        }

        .danger-icon {
          color: var(--danger);
          margin-bottom: 20px;
        }

        .error-card h2 {
          font-size: 1.6rem;
          font-weight: 800;
          margin-bottom: 12px;
          letter-spacing: -0.02em;
        }

        .error-card p {
          color: var(--text-secondary);
          line-height: 1.5;
          margin-bottom: 30px;
        }

        .error-actions {
          display: flex;
          gap: 12px;
          width: 100%;
          justify-content: center;
        }

        /* Confetti Pieces */
        .confetti-container {
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 1;
          overflow: hidden;
        }

        .confetti-piece {
          position: absolute;
          top: -20px;
          border-radius: 3px;
          opacity: 0.85;
          animation: confettiFall linear infinite;
        }

        @keyframes confettiFall {
          0% { transform: translateY(0) rotate(0deg); opacity: 1; }
          100% { transform: translateY(105vh) rotate(720deg); opacity: 0; }
        }

        /* Glow Bubble Background elements */
        .glow-bubble {
          position: absolute;
          border-radius: 50%;
          filter: blur(100px);
          pointer-events: none;
          z-index: 0;
        }

        .gb-1 {
          width: 300px;
          height: 300px;
          background: rgba(59, 130, 246, 0.1);
          top: 15%;
          right: 15%;
        }

        .gb-2 {
          width: 350px;
          height: 350px;
          background: rgba(16, 185, 129, 0.06);
          bottom: 15%;
          left: 10%;
        }

        /* Rest Day & Intro layouts */
        .rest-day-container, .intro-container, .completed-container {
          position: relative;
          width: 100%;
          min-height: calc(100vh - 120px);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          z-index: 1;
        }

        .rest-day-content, .intro-content, .completed-content {
          max-width: 620px;
          width: 100%;
          padding: 40px;
          background: var(--glass-bg);
          backdrop-filter: blur(16px);
          border: 1px solid var(--border-light);
          border-radius: 24px;
          text-align: center;
          box-shadow: var(--card-shadow);
          z-index: 2;
        }

        .badge-pill {
          background: rgba(59, 130, 246, 0.08);
          color: var(--accent-blue);
          font-weight: 800;
          font-size: 0.85rem;
          padding: 6px 16px;
          border-radius: 100px;
          border: 1px solid var(--border-accent);
          text-transform: uppercase;
          letter-spacing: 0.1em;
          display: inline-block;
          margin-bottom: 24px;
        }

        .main-title {
          font-size: clamp(2rem, 5vw, 2.75rem);
          font-weight: 900;
          letter-spacing: -0.04em;
          line-height: 1.15;
          margin-bottom: 12px;
        }

        .subtitle {
          color: var(--text-secondary);
          font-size: 1.1rem;
          line-height: 1.6;
          margin-bottom: 32px;
          max-width: 500px;
          margin-left: auto;
          margin-right: auto;
        }

        /* Workout Info Meta Grid */
        .workout-meta-row {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 24px;
          margin-bottom: 32px;
          background: var(--bg-surface-raised);
          border: 1px solid var(--border-light);
          padding: 12px 24px;
          border-radius: 16px;
        }

        .meta-item {
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        .meta-label {
          font-size: 0.75rem;
          color: var(--text-muted);
          text-transform: uppercase;
          font-weight: 700;
          letter-spacing: 0.05em;
          margin-bottom: 4px;
        }

        .meta-value {
          font-size: 1rem;
          font-weight: 750;
          color: var(--text-primary);
        }

        .meta-divider {
          width: 1px;
          height: 30px;
          background: var(--border-light);
        }

        /* Exercises Preview */
        .outline-card {
          background: var(--bg-surface-raised);
          border: 1px solid var(--border-light);
          border-radius: 18px;
          padding: 24px;
          margin-bottom: 32px;
          text-align: start;
        }

        .outline-card h3 {
          font-size: 1rem;
          font-weight: 750;
          color: var(--text-primary);
          margin-bottom: 16px;
        }

        .outline-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
          max-height: 220px;
          overflow-y: auto;
          padding-inline-end: 6px;
        }

        .outline-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 12px 16px;
          background: var(--bg-surface);
          border-radius: 12px;
          border: 1px solid var(--border-light);
        }

        .outline-item-left {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .index-circle {
          display: flex;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          background: var(--bg-tertiary);
          color: var(--text-secondary);
          align-items: center;
          justify-content: center;
          font-size: 0.8rem;
          font-weight: 700;
        }

        .drill-name {
          font-size: 0.95rem;
          font-weight: 650;
        }

        .outline-item-right {
          font-size: 0.85rem;
          color: var(--text-muted);
          font-weight: 600;
        }

        .intro-actions {
          display: flex;
          gap: 14px;
          justify-content: center;
        }

        .intro-actions .start-btn {
          display: flex;
          align-items: center;
          gap: 10px;
          box-shadow: 0 8px 24px rgba(37, 99, 235, 0.25);
        }

        /* Rest Day Active Days grid */
        .schedule-selector {
          margin-bottom: 32px;
          text-align: start;
        }

        .schedule-selector h3 {
          font-size: 1rem;
          color: var(--text-primary);
          margin-bottom: 16px;
          font-weight: 750;
        }

        .schedule-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 10px;
        }

        .day-select-btn {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 14px 18px;
          background: var(--bg-surface-raised);
          border: 1px solid var(--border-light);
          border-radius: 14px;
          color: var(--text-primary);
          cursor: pointer;
          transition: all 0.2s ease-in-out;
          text-align: start;
        }

        .day-select-btn:hover {
          background: var(--bg-tertiary);
          border-color: var(--border-accent);
          transform: translateY(-1px);
        }

        .day-name {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .play-icon {
          color: var(--accent-blue-light);
        }

        .drills-count {
          font-size: 0.85rem;
          color: var(--text-muted);
          font-weight: 600;
        }

        /* Active Workout Layout */
        .player-container {
          height: calc(100vh - 80px);
          display: flex;
          flex-direction: column;
          position: relative;
          background-color: var(--bg-primary);
        }

        .player-header {
          height: 70px;
          padding: 0 24px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 1px solid var(--border-light);
          background: var(--glass-bg);
          backdrop-filter: blur(8px);
          z-index: 10;
        }

        .header-left {
          display: flex;
          align-items: center;
          gap: 16px;
        }

        .btn-back-arrow {
          background: transparent;
          border: none;
          color: var(--text-secondary);
          cursor: pointer;
          padding: 8px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: background-color 0.2s;
        }

        .btn-back-arrow:hover {
          background-color: rgba(255, 255, 255, 0.05);
          color: var(--text-primary);
        }

        .header-left h2 {
          font-size: 1.05rem;
          font-weight: 800;
          margin: 0;
          line-height: 1.2;
        }

        .header-plan-subtitle {
          font-size: 0.8rem;
          color: var(--text-muted);
          display: block;
        }

        .header-right {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .session-timer-badge {
          display: flex;
          align-items: center;
          gap: 8px;
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid var(--border-light);
          padding: 6px 16px;
          border-radius: 40px;
          color: var(--text-primary);
        }

        .timer-text {
          font-family: monospace;
          font-weight: 750;
          font-size: 1.05rem;
        }

        .btn-pause-toggle {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          background: var(--bg-surface-raised);
          border: 1px solid var(--border-light);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          color: var(--text-primary);
          transition: all 0.2s;
        }

        .btn-pause-toggle:hover {
          background: var(--bg-tertiary);
          border-color: var(--accent-blue-light);
        }

        .top-progress-track {
          height: 4px;
          background: var(--bg-tertiary);
          width: 100%;
          position: relative;
        }

        .top-progress-fill {
          height: 100%;
          background: linear-gradient(90deg, var(--accent-blue) 0%, var(--accent-blue-light) 100%);
          width: 0%;
          transition: width 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }

        /* Split Panels */
        .player-split {
          flex: 1;
          display: grid;
          grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
          height: calc(100vh - 154px);
          min-height: 0;
        }

        .player-left {
          padding: 24px;
          display: flex;
          flex-direction: column;
          gap: 20px;
          border-inline-end: 1px solid var(--border-light);
          overflow-y: auto;
        }

        .video-player-frame {
          width: 100%;
          border-radius: 20px;
          overflow: hidden;
          box-shadow: 0 10px 30px rgba(0,0,0,0.4);
          background: #000;
        }

        .instructions-card {
          background: var(--bg-surface-raised);
          border: 1px solid var(--border-light);
          padding: 20px;
          border-radius: 16px;
        }

        .instructions-card h4 {
          margin: 0 0 10px 0;
          font-size: 0.95rem;
          color: var(--text-primary);
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .instructions-card h4 svg {
          color: var(--accent-blue-light);
        }

        .instructions-card p {
          margin: 0;
          font-size: 0.9rem;
          color: var(--text-secondary);
          line-height: 1.6;
        }

        .player-right {
          padding: 24px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          background: var(--bg-surface);
          overflow-y: auto;
        }

        .exercise-info-section {
          display: flex;
          flex-direction: column;
          gap: 24px;
        }

        .exercise-progress-badge {
          font-size: 0.75rem;
          color: var(--accent-blue);
          fontWeight: 800;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          display: inline-block;
        }

        .exercise-name {
          font-size: clamp(1.5rem, 3.5vw, 2.1rem);
          font-weight: 900;
          letter-spacing: -0.03em;
          margin-top: 4px;
          margin-bottom: 16px;
          text-align: start;
        }

        .exercise-stats-cards {
          display: flex;
          gap: 12px;
        }

        .stat-card {
          flex: 1;
          padding: 12px;
          background: var(--bg-surface-raised);
          border: 1px solid var(--border-light);
          border-radius: 12px;
          text-align: center;
        }

        .stat-label {
          display: block;
          font-size: 0.7rem;
          color: var(--text-muted);
          text-transform: uppercase;
          font-weight: 700;
          margin-bottom: 2px;
        }

        .stat-value {
          font-size: 1.2rem;
          font-weight: 850;
          color: var(--text-primary);
        }

        .sets-tracker-box {
          border-top: 1px solid var(--border-light);
          padding-top: 20px;
        }

        .sets-tracker-box h4 {
          margin: 0 0 14px 0;
          font-size: 0.9rem;
          color: var(--text-secondary);
          font-weight: 700;
          text-align: start;
        }

        .sets-list-rows {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .set-row-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 16px;
          background: var(--bg-surface-raised);
          border: 1px solid var(--border-light);
          border-radius: 12px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .set-row-item:hover {
          background: var(--bg-tertiary);
          border-color: var(--border-accent);
        }

        .set-row-item.completed {
          background: rgba(16, 185, 129, 0.04);
          border-color: rgba(16, 185, 129, 0.2);
        }

        .set-title {
          font-weight: 650;
          color: var(--text-secondary);
          transition: color 0.2s;
        }

        .set-row-item.completed .set-title {
          color: var(--accent-green);
        }

        .set-row-right {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .set-reps {
          font-size: 0.85rem;
          color: var(--text-muted);
        }

        .custom-checkbox {
          width: 22px;
          height: 22px;
          border-radius: 6px;
          border: 2px solid var(--border-light);
          display: flex;
          align-items: center;
          justify-content: center;
          color: #070a13;
          background: transparent;
          transition: all 0.2s;
        }

        .set-row-item.completed .custom-checkbox {
          background: var(--accent-green);
          border-color: var(--accent-green);
          color: #fff;
        }

        .player-actions-panel {
          border-top: 1px solid var(--border-light);
          padding-top: 20px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .complete-btn {
          padding: 14px 20px;
          border-radius: 40px;
          font-size: 0.95rem;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          font-weight: 750;
          width: 100%;
        }

        .secondary-btn-accent {
          background: var(--bg-surface-raised);
          border: 1px solid var(--border-light);
          color: var(--text-primary);
          transition: background-color 0.2s, border-color 0.2s;
        }
        .secondary-btn-accent:hover {
          background: var(--bg-tertiary);
          border-color: var(--border-accent);
        }

        .completed-pulse {
          background: linear-gradient(135deg, var(--accent-green) 0%, #059669 100%);
          color: #fff;
          box-shadow: 0 6px 20px rgba(16, 185, 129, 0.25);
          animation: completePulse 2s infinite;
          border: none;
        }

        @keyframes completePulse {
          0% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.6); }
          70% { box-shadow: 0 0 0 10px rgba(16, 185, 129, 0); }
          100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
        }

        .nav-navigation-row {
          display: flex;
          gap: 10px;
        }

        .finish-workout-btn {
          background: linear-gradient(135deg, #fbbf24 0%, #d97706 100%);
          color: #070a13;
          font-weight: 800;
          border: none;
          box-shadow: 0 6px 15px rgba(251, 191, 36, 0.15);
        }

        .finish-workout-btn:hover {
          background: linear-gradient(135deg, #fcd34d 0%, #b45309 100%);
          transform: translateY(-1px);
        }

        /* Overlays Pause & Rest */
        .fullscreen-overlay {
          position: fixed;
          inset: 0;
          z-index: 150;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
        }

        .pause-overlay {
          background: rgba(7, 10, 19, 0.85);
          backdrop-filter: blur(8px);
        }

        .rest-overlay {
          background: radial-gradient(circle at center, rgba(11, 16, 32, 0.99) 0%, #070a13 100%);
        }

        .overlay-box {
          max-width: 480px;
          width: 100%;
          text-align: center;
          padding: 40px;
          border-radius: 24px;
          z-index: 10;
        }

        .pause-overlay h1 {
          font-size: 2.25rem;
          font-weight: 900;
          margin-bottom: 8px;
          letter-spacing: -0.02em;
        }

        .pause-overlay p {
          color: var(--text-secondary);
          margin-bottom: 30px;
        }

        .rest-box {
          background: transparent;
        }

        .rest-success-tag {
          font-size: 0.8rem;
          color: var(--accent-green);
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.1em;
          display: inline-block;
          margin-bottom: 8px;
        }

        .rest-box h2 {
          font-size: 2.25rem;
          font-weight: 900;
          margin-bottom: 30px;
          letter-spacing: -0.02em;
        }

        .rest-timer-radial {
          position: relative;
          width: 200px;
          height: 200px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto 36px;
          box-shadow: 0 10px 30px rgba(0,0,0,0.5);
          transition: background 0.2s;
        }

        .radial-inner {
          width: 182px;
          height: 182px;
          border-radius: 50%;
          background-color: #070a13;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
        }

        .countdown-number {
          font-size: 4rem;
          font-weight: 900;
          color: var(--text-primary);
          font-family: monospace;
          line-height: 1;
        }

        .countdown-label {
          font-size: 0.7rem;
          color: var(--text-muted);
          text-transform: uppercase;
          letter-spacing: 0.05em;
          margin-top: 4px;
        }

        .rest-actions {
          display: flex;
          gap: 16px;
          justify-content: center;
          align-items: center;
        }

        .btn-sound-toggle {
          background: transparent;
          border: none;
          color: var(--text-secondary);
          cursor: pointer;
          padding: 10px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: background-color 0.2s, color 0.2s;
        }

        .btn-sound-toggle:hover {
          background-color: rgba(255,255,255,0.03);
          color: var(--text-primary);
        }

        /* Completed View */
        .trophy-badge {
          width: 100px;
          height: 100px;
          border-radius: 50%;
          background: linear-gradient(135deg, #fbbf24 0%, #d97706 100%);
          color: #070a13;
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto 24px;
          box-shadow: 0 10px 25px rgba(251, 191, 36, 0.25);
          animation: awardScale 1s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
        }

        @keyframes awardScale {
          0% { transform: scale(0.3) rotate(-30deg); opacity: 0; }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }

        .stats-box {
          background: var(--bg-surface-raised);
          border: 1px solid var(--border-light);
          border-radius: 20px;
          padding: 24px;
          margin-bottom: 24px;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 16px;
        }

        .stat-item {
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        .stat-icon {
          margin-bottom: 8px;
        }
        .stat-icon.blue { color: var(--accent-blue-light); }
        .stat-icon.red { color: var(--danger); }
        .stat-icon.green { color: var(--accent-green); }

        .stat-item .stat-label {
          font-size: 0.7rem;
          color: var(--text-muted);
          font-weight: 700;
          text-transform: uppercase;
        }

        .stat-item .stat-value {
          font-size: 1.1rem;
          font-weight: 800;
          color: var(--text-primary);
          margin-top: 4px;
          word-break: break-word;
        }

        .history-info-msg {
          font-size: 0.85rem;
          color: var(--text-muted);
          margin-bottom: 32px;
          line-height: 1.5;
        }

        /* Buttons custom */
        .btn-large {
          padding: 12px 28px;
          font-size: 1rem;
          border-radius: 40px;
        }

        /* Premium Skeleton Styles */
        .skeleton-container {
          width: 100%;
          max-width: 1100px;
          margin: 0 auto;
          padding: 16px;
        }

        .shimmer {
          background: linear-gradient(90deg, var(--bg-surface-raised) 25%, var(--bg-tertiary) 50%, var(--bg-surface-raised) 75%);
          background-size: 200% 100%;
          animation: loadingShimmer 1.5s infinite;
        }

        @keyframes loadingShimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }

        .skeleton-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
        }

        .skeleton-progress-bar {
          height: 4px;
          width: 100%;
          margin-bottom: 24px;
          border-radius: 2px;
        }

        .skeleton-split {
          display: grid;
          grid-template-columns: 1.3fr 1fr;
          gap: 24px;
        }

        .skeleton-left {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }

        .skeleton-video {
          aspect-ratio: 16/9;
          width: 100%;
          border-radius: 18px;
        }

        .skeleton-card {
          width: 100%;
          border-radius: 16px;
        }

        .skeleton-right {
          display: flex;
          flex-direction: column;
        }

        .skeleton-stats-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 12px;
          margin-bottom: 30px;
        }

        .skeleton-stat-card {
          height: 60px;
          border-radius: 12px;
        }

        .skeleton-sets-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
          margin-bottom: 30px;
        }

        .skeleton-set-row {
          height: 50px;
          border-radius: 12px;
        }

        /* Responsive Breakpoints */
        @media (max-width: 991px) {
          .player-container {
            height: auto;
            min-height: calc(100vh - 80px);
          }
          .player-split {
            grid-template-columns: 1fr;
            display: flex;
            flex-direction: column;
            height: auto;
          }
          .player-left {
            border-inline-end: none;
            border-bottom: 1px solid var(--border-light);
            padding: 20px;
            overflow-y: visible;
          }
          .player-right {
            padding: 20px;
            background: transparent;
            overflow-y: visible;
          }
          .skeleton-split {
            grid-template-columns: 1fr;
          }
          .rest-day-content, .intro-content, .completed-content {
            padding: 28px 20px;
          }
          .workout-meta-row {
            flex-direction: column;
            gap: 12px;
            padding: 16px;
          }
          .meta-divider {
            width: 80%;
            height: 1px;
          }
        }

        @media (max-width: 576px) {
          .player-header {
            height: auto;
            padding: 12px 16px;
            flex-direction: column;
            gap: 12px;
            align-items: stretch;
          }
          .player-header > div {
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          .header-left {
            gap: 10px;
          }
          .header-left h2 {
            font-size: 0.95rem;
          }
          .player-left, .player-right {
            padding: 16px;
          }
          .exercise-stats-cards {
            gap: 8px;
          }
          .stat-value {
            font-size: 1.05rem;
          }
          .stats-grid {
            grid-template-columns: 1fr;
            gap: 12px;
          }
          .intro-actions {
            flex-direction: column;
            width: 100%;
          }
          .intro-actions .btn {
            width: 100%;
            justify-content: center;
          }
          .error-actions {
            flex-direction: column;
            width: 100%;
          }
          .error-actions .btn {
            width: 100%;
          }
        }
      `}</style>

    </div>
  );
}
