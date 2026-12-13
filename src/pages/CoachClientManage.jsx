import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, Loader2, Save, RefreshCw, PlusCircle, Trash, Play, AlertCircle, Check,
  User, Dumbbell, Utensils, TrendingUp, ListChecks, ClipboardList, MessageSquare
} from 'lucide-react';
import api, { clientService, workoutService, dietService, subscriptionService, videoService } from '../services/api';
import { useTranslation } from 'react-i18next';
import ProgressView from '../components/coaching/ProgressView';
import Chat from '../components/coaching/Chat';
import { IntakeView } from '../components/coaching/Intake';
import { TemplateBar, HabitsEditor } from '../components/coaching/CoachClientTools';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function CoachClientManage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const clientId = searchParams.get('clientId');
  const TABS = ['profile', 'workout', 'diet', 'progress', 'habits', 'intake', 'messages'];
  const tab = TABS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'profile';
  const setTab = (next) => {
    const p = new URLSearchParams(searchParams);
    p.set('tab', next);
    setSearchParams(p, { replace: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';

  // General Loading & Status states
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState({ text: '', isError: false });
  const [savingState, setSavingState] = useState({ type: '', active: false });

  // Confirmation Modal state
  const [confirmModal, setConfirmModal] = useState({ show: false, title: '', message: '', onConfirm: null });

  // Client & Subscription state
  const [client, setClient] = useState(null);
  const [subscription, setSubscription] = useState({
    startDate: '',
    endDate: '',
    cycle: 'monthly',
    status: 'active',
    nutritionPlan: '',
    trainingGoals: ''
  });

  // Workout state
  const [workoutCycleName, setWorkoutCycleName] = useState('Hypertrophy phase');
  const [trainingDaysPerWeek, setTrainingDaysPerWeek] = useState(3);
  const [selectedDays, setSelectedDays] = useState(['Monday', 'Wednesday', 'Friday']);
  const [schedule, setSchedule] = useState({
    Sunday: [], Monday: [], Tuesday: [], Wednesday: [], Thursday: [], Friday: [], Saturday: []
  });

  // Diet state
  const [dietTitle, setDietTitle] = useState('Lean mass - 2200 kcal');
  const [dietCalories, setDietCalories] = useState(2200);
  const [meals, setMeals] = useState([
    { name: 'Breakfast', calories: 550, description: 'Prepare scrambled eggs', ingredients: '2 whole eggs, 100g egg whites, 50g oats' },
    { name: 'Lunch', calories: 720, description: 'Grill chicken breast', ingredients: '200g Chicken Breast, 150g White Rice, 15g Olive Oil' }
  ]);
  const [calculationTimeouts, setCalculationTimeouts] = useState({});
  const [profileData, setProfileData] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    gender: 'male',
    age: '',
    country: '',
    city: '',
    clientTags: '',
    aiFeaturesEnabled: true,
    accountStatus: 'pending'
  });

  const handleProfileFieldChange = (field, value) => {
    setProfileData(prev => ({ ...prev, [field]: value }));
  };

  // Load client data & workout plan on mount
  useEffect(() => {
    if (!clientId) {
      setError(t('coach.clientNotFound'));
      setLoading(false);
      return;
    }
    loadClientData();
  }, [clientId]);

  const loadClientData = async () => {
    try {
      setLoading(true);
      setError('');
      
      // 1. Fetch client base profile & subscription
      const clientRes = await clientService.getClient(clientId);
      if (clientRes.data && clientRes.data.success && clientRes.data.data) {
        const clientInfo = clientRes.data.data.client;
        setClient(clientInfo);
        setProfileData({
          firstName: clientInfo.first_name || '',
          lastName: clientInfo.last_name || '',
          phone: clientInfo.phone || '',
          gender: clientInfo.gender || 'male',
          age: clientInfo.age || '',
          country: clientInfo.country || '',
          city: clientInfo.city || '',
          clientTags: clientInfo.client_tags || '',
          aiFeaturesEnabled: clientInfo.ai_features_enabled !== false,
          accountStatus: clientInfo.account_status || 'pending'
        });

        const subInfo = clientRes.data.data.subscription;
        if (subInfo) {
          setSubscription({
            startDate: subInfo.start_date ? subInfo.start_date.split('T')[0] : '',
            endDate: subInfo.end_date ? subInfo.end_date.split('T')[0] : '',
            cycle: subInfo.plan_type || 'monthly',
            status: subInfo.status || 'active',
            nutritionPlan: clientInfo.nutrition_plan || '',
            trainingGoals: clientInfo.training_goals || ''
          });
        } else {
          setSubscription(prev => ({
            ...prev,
            nutritionPlan: clientInfo.nutrition_plan || '',
            trainingGoals: clientInfo.training_goals || ''
          }));
        }
      }

      // 2. Fetch existing workout plan
      try {
        const workoutRes = await workoutService.getClientWorkouts(clientId);
        if (workoutRes.data && workoutRes.data.success && workoutRes.data.data) {
          const plans = workoutRes.data.data;
          const plan = Array.isArray(plans) ? plans[0] : plans;
          if (plan) {
            setWorkoutCycleName(plan.cycle_name || 'Workout Plan');
            
            let weeklyDays = [];
            try {
              weeklyDays = plan.weekly_structure ? (typeof plan.weekly_structure === 'string' ? JSON.parse(plan.weekly_structure) : plan.weekly_structure) : [];
            } catch (e) {
              weeklyDays = plan.weekly_days || [];
            }
            if (Array.isArray(weeklyDays) && weeklyDays.length > 0) {
              setSelectedDays(weeklyDays);
              setTrainingDaysPerWeek(weeklyDays.length);
            }

            // Merge schedule
            const loadedSchedule = {
              Sunday: [], Monday: [], Tuesday: [], Wednesday: [], Thursday: [], Friday: [], Saturday: []
            };
            
            if (plan.schedule) {
              WEEKDAYS.forEach(day => {
                loadedSchedule[day] = plan.schedule[day] || [];
              });
            } else if (Array.isArray(plan.exercises)) {
              plan.exercises.forEach(ex => {
                const dayName = WEEKDAYS[ex.day_number] || 'Sunday';
                loadedSchedule[dayName].push({
                  id: ex.id,
                  exercise_name: ex.exercise_name || ex.name,
                  sets: ex.sets,
                  reps: ex.reps,
                  rest_seconds: ex.rest_seconds,
                  notes: ex.description_en || ex.notes,
                  video_url: ex.video_url
                });
              });
            }
            setSchedule(loadedSchedule);
          }
        }
      } catch (err) {
        console.warn('Failed to fetch existing workout plan:', err);
      }

      // 3. Fetch existing diet plan
      try {
        const dietRes = await dietService.getClientDiet(clientId);
        if (dietRes.data && dietRes.data.success && dietRes.data.data) {
          const dietPlan = dietRes.data.data;
          setDietTitle(dietPlan.title || 'Lean mass - 2200 kcal');
          setDietCalories(dietPlan.total_calories || 2200);

          if (Array.isArray(dietPlan.meals)) {
            setMeals(dietPlan.meals.map(m => ({
              name: m.name,
              calories: m.calories,
              description: m.description,
              ingredients: m.ingredients
            })));
          }
        }
      } catch (err) {
        console.warn('Failed to fetch diet details:', err);
      }

    } catch (err) {
      console.error('Error loading client:', err);
      setError(err.response?.data?.message || t('coach.clientNotFound'));
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfileDetails = async () => {
    try {
      setSavingState({ type: 'profile', active: true });
      const payload = {
        first_name: profileData.firstName,
        last_name: profileData.lastName,
        phone: profileData.phone,
        gender: profileData.gender,
        age: profileData.age,
        country: profileData.country,
        city: profileData.city,
        client_tags: profileData.clientTags,
        ai_features_enabled: profileData.aiFeaturesEnabled,
        account_status: profileData.accountStatus
      };

      const res = await api.put(`/api/coach/clients/${clientId}/details`, payload);
      if (res.data && res.data.success) {
        showMessage('✅ Client profile and status saved successfully');
        // Refresh base information
        const updatedClient = res.data.data?.client || res.data.client;
        if (updatedClient) setClient(updatedClient);
      }
    } catch (err) {
      console.error('Error saving client details:', err);
      showMessage(err.response?.data?.message || 'Failed to save client details', true);
    } finally {
      setSavingState({ type: '', active: false });
    }
  };

  const handleUpdateClientStatus = async (newStatus) => {
    try {
      setSavingState({ type: 'status', active: true });
      const res = await api.put(`/api/coach/clients/${clientId}/status`, { status: newStatus });
      if (res.data && res.data.success) {
        showMessage(lang === 'ar' ? '✅ تم تحديث حالة تفعيل العميل بنجاح' : `✅ Client activation status successfully updated to ${newStatus}`);
        setProfileData(prev => ({ ...prev, accountStatus: newStatus }));
        setClient(prev => prev ? ({ ...prev, account_status: newStatus }) : null);
      }
    } catch (err) {
      console.error('Error updating status:', err);
      showMessage(err.response?.data?.message || 'Failed to update client status', true);
    } finally {
      setSavingState({ type: '', active: false });
    }
  };

  const showMessage = (text, isError = false) => {
    setStatusMessage({ text, isError });
    setTimeout(() => {
      setStatusMessage({ text: '', isError: false });
    }, 5000);
  };

  const showConfirmation = (title, message, onConfirm) => {
    setConfirmModal({
      show: true,
      title,
      message,
      onConfirm: () => {
        onConfirm();
        setConfirmModal(prev => ({ ...prev, show: false }));
      }
    });
  };

  // --- Handlers for general subscription edits ---
  const handleSubscriptionChange = (e) => {
    const { name, value } = e.target;
    setSubscription(prev => ({ ...prev, [name]: value }));
  };

  const handleApplyChanges = async () => {
    if (!subscription.startDate || !subscription.endDate) {
      showMessage(t('coach.datesRequired'), true);
      return;
    }
    const start = new Date(subscription.startDate);
    const end = new Date(subscription.endDate);
    if (start > end) {
      showMessage(t('coach.startBeforeEnd'), true);
      return;
    }

    try {
      setSavingState({ type: 'all', active: true });
      const payload = {
        start_date: subscription.startDate,
        end_date: subscription.endDate,
        cycle: subscription.cycle,
        status: subscription.status,
        nutritionPlan: subscription.nutritionPlan,
        trainingGoals: subscription.trainingGoals
      };
      
      const res = await subscriptionService.updateSubscription(clientId, payload);
      if (res.data && res.data.success) {
        showMessage('✅ ' + t('settings.profileSaveSuccess'));
      }
    } catch (err) {
      console.error('Error updating subscription:', err);
      showMessage(err.response?.data?.message || 'Failed to update subscription', true);
    } finally {
      setSavingState({ type: '', active: false });
    }
  };

  // --- Workout plan builder handlers ---
  const handleTrainingDaysCountChange = (e) => {
    const count = parseInt(e.target.value);
    setTrainingDaysPerWeek(count);
    
    // Auto-select first N days from Monday
    const order = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const autoDays = order.slice(0, count);
    setSelectedDays(autoDays);
  };

  const handleDayCheckboxChange = (day) => {
    setSelectedDays(prev => {
      let updated;
      if (prev.includes(day)) {
        updated = prev.filter(d => d !== day);
      } else {
        updated = [...prev, day];
      }
      setTrainingDaysPerWeek(updated.length);
      return updated;
    });
  };

  const handleAddExercise = (day) => {
    setSchedule(prev => ({
      ...prev,
      [day]: [
        ...prev[day],
        { exercise_name: '', sets: '', reps: '', rest_seconds: '', notes: '', video_url: '' }
      ]
    }));
  };

  const handleExerciseChange = (day, idx, field, value) => {
    setSchedule(prev => {
      const updatedList = [...prev[day]];
      updatedList[idx] = { ...updatedList[idx], [field]: value };
      return { ...prev, [day]: updatedList };
    });
  };

  const handleRemoveExercise = (day, idx) => {
    setSchedule(prev => ({
      ...prev,
      [day]: prev[day].filter((_, i) => i !== idx)
    }));
  };

  const handleVideoUpload = async (day, idx, file) => {
    if (!file) return;
    
    const exerciseName = schedule[day][idx].exercise_name;
    if (!exerciseName.trim()) {
      showMessage('Please enter an exercise name before uploading a video', true);
      return;
    }

    try {
      setSavingState({ type: `upload-${day}-${idx}`, active: true });
      const fd = new FormData();
      fd.append('video', file);
      fd.append('clientId', clientId);
      fd.append('day', day);
      fd.append('exerciseName', exerciseName);

      const res = await videoService.uploadVideo(fd);

      if (res.data && res.data.success) {
        const videoUrl = res.data.data?.videoUrl || res.data.url;
        handleExerciseChange(day, idx, 'video_url', videoUrl);
        showMessage('✅ ' + t('coach.uploadSuccess'));
      }
    } catch (err) {
      console.error('Video upload error:', err);
      showMessage(err.response?.data?.message || 'Video upload failed', true);
    } finally {
      setSavingState({ type: '', active: false });
    }
  };

  const handleSaveWorkoutPlan = async () => {
    try {
      setSavingState({ type: 'workout', active: true });
      
      const daysPayload = selectedDays.map(dayName => {
        const exercises = schedule[dayName].map(ex => ({
          exercise_name: ex.exercise_name,
          sets: ex.sets ? parseInt(ex.sets) : null,
          reps: ex.reps ? parseInt(ex.reps) : null,
          rest_seconds: ex.rest_seconds ? parseInt(ex.rest_seconds) : null,
          notes: ex.notes || null,
          video_url: ex.video_url || null
        }));
        return {
          day: dayName,
          workout_name: workoutCycleName,
          exercises,
          exercisesForDay: exercises
        };
      });

      const payload = {
        cycle_name: workoutCycleName,
        cycle_duration_days: 30, // Default 30 days
        total_sessions: selectedDays.length * 4, // Estimate
        weekly_days: selectedDays,
        days: daysPayload
      };

      const res = await workoutService.assignWorkout(clientId, payload);
      if (res.data && res.data.success) {
        showMessage('✅ ' + t('coach.saveSuccess'));
      }
    } catch (err) {
      console.error('Error saving workout plan:', err);
      showMessage(err.response?.data?.message || 'Failed to save workout plan', true);
    } finally {
      setSavingState({ type: '', active: false });
    }
  };

  const handleResetWorkout = () => {
    showConfirmation(t('coach.resetWorkoutTitle'), t('coach.resetWorkoutDesc'), () => {
      const emptySchedule = {
        Sunday: [], Monday: [], Tuesday: [], Wednesday: [], Thursday: [], Friday: [], Saturday: []
      };
      setSchedule(emptySchedule);
      setSelectedDays(['Monday', 'Wednesday', 'Friday']);
      setTrainingDaysPerWeek(3);
      setWorkoutCycleName('Hypertrophy phase');
    });
  };

  // --- Diet plan builder handlers ---
  const handleCalculateNutrition = async (idx, text) => {
    if (!text || text.trim() === '') {
      setMeals(prev => {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], calories: '', protein: 0, carbs: 0, fats: 0, fiber: 0, micros: null, error: '' };
        return updated;
      });
      return;
    }

    try {
      const res = await dietService.calculateNutrition({ ingredientsText: text });
      if (res.data && res.data.success && res.data.data) {
        const nutrition = res.data.data;
        setMeals(prev => {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            calories: nutrition.total_calories || '',
            protein: nutrition.total_protein || 0,
            carbs: nutrition.total_carbs || 0,
            fats: nutrition.total_fats || 0,
            fiber: nutrition.totals?.fiber || 0,
            micros: nutrition.totals,
            error: ''
          };
          return updated;
        });
      }
    } catch (err) {
      setMeals(prev => {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], error: '⚠️ Unrecognized ingredients. Write e.g. "200g Chicken, 150g Rice"' };
        return updated;
      });
    }
  };

  const handleMealChange = (idx, field, value) => {
    setMeals(prev => {
      const updated = [...prev];
      updated[idx] = { ...updated[idx], [field]: value };
      return updated;
    });

    if (field === 'ingredients') {
      if (calculationTimeouts[idx]) {
        clearTimeout(calculationTimeouts[idx]);
      }
      
      const timeoutId = setTimeout(() => {
        handleCalculateNutrition(idx, value);
      }, 700);

      setCalculationTimeouts(prev => ({
        ...prev,
        [idx]: timeoutId
      }));
    }
  };

  const handleAddMeal = () => {
    setMeals(prev => [...prev, { name: '', calories: '', description: '', ingredients: '' }]);
  };

  const handleRemoveMeal = (idx) => {
    setMeals(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSaveDietPlan = async () => {
    try {
      setSavingState({ type: 'diet', active: true });

      const parsedMeals = meals.map(m => ({
        name: m.name || t('coach.defaultMealName'),
        calories: m.calories ? parseInt(m.calories) : null,
        description: m.description || null,
        ingredients: m.ingredients || null
      }));

      const payload = {
        title_ar: dietTitle,
        total_calories: parseInt(dietCalories),
        meals: parsedMeals
      };

      const res = await dietService.assignDiet(clientId, payload);
      if (res.data && res.data.success) {
        showMessage('✅ ' + t('coach.saveSuccess'));
      }
    } catch (err) {
      console.error('Error saving diet plan:', err);
      showMessage(err.response?.data?.message || 'Failed to save diet plan', true);
    } finally {
      setSavingState({ type: '', active: false });
    }
  };

  const handleClearDiet = () => {
    setDietTitle('');
    setDietCalories(2000);
    setMeals([]);
  };

  // --- Plan templates ---
  const getWorkoutTemplate = () => ({ cycle_name: workoutCycleName, selectedDays, schedule });
  const applyWorkoutTemplate = (p) => {
    const empty = { Sunday: [], Monday: [], Tuesday: [], Wednesday: [], Thursday: [], Friday: [], Saturday: [] };
    const next = { ...empty };
    for (const d of Object.keys(empty)) next[d] = (p.schedule?.[d] || []).map((e) => ({ ...e, sets: e.sets ?? '', reps: e.reps ?? '', rest_seconds: e.rest_seconds ?? '', notes: e.notes || '', video_url: e.video_url || '' }));
    setWorkoutCycleName(p.cycle_name || workoutCycleName);
    setSelectedDays(p.selectedDays || []);
    setTrainingDaysPerWeek((p.selectedDays || []).length || 1);
    setSchedule(next);
  };
  const getDietTemplate = () => ({
    title: dietTitle,
    total_calories: parseInt(dietCalories, 10) || null,
    meals: meals.map((m) => ({ name: m.name, calories: m.calories ? parseInt(m.calories, 10) : null, description: m.description || null, ingredients: m.ingredients || null }))
  });
  const applyDietTemplate = (p) => {
    setDietTitle(p.title || '');
    setDietCalories(p.total_calories || '');
    const list = (p.meals || []).map((m) => ({ name: m.name || '', calories: m.calories || '', description: m.description || '', ingredients: m.ingredients || '' }));
    setMeals(list);
    list.forEach((m, i) => m.ingredients && handleCalculateNutrition(i, m.ingredients));
  };

  if (loading) {
    return (
      <div className="container" style={{ minHeight: '80vh', display: 'flex', justifyContent: 'center', alignItems: 'center', flexDirection: 'column' }}>
        <Loader2 className="spinner" size={40} style={{ color: 'var(--accent-blue)' }} />
        <p style={{ marginTop: '16px', color: 'var(--text-muted)' }}>{t('coach.clientRosterLoading')}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container" style={{ padding: '60px 20px', textAlign: 'center' }}>
        <AlertCircle size={48} style={{ color: 'var(--danger)', marginBottom: '16px' }} />
        <h2>{t('coach.clientNotFound')}</h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: '24px' }}>{error}</p>
        <button className="btn btn-secondary" onClick={() => navigate('/coach-dashboard')}>
          <ArrowLeft size={16} /> {t('coach.backToConsole')}
        </button>
      </div>
    );
  }

  const clientInitials = client 
    ? `${client.first_name?.charAt(0) || ''}${client.last_name?.charAt(0) || ''}`.toUpperCase() 
    : 'C';

  return (
    <div className="app-wrapper animate-fade-in-up" style={{ padding: '40px 0 80px' }}>
      <div className="container">
        
        {/* Top bar with back navigation */}
        <button 
          className="btn btn-secondary" 
          style={{ marginBottom: '24px', borderRadius: '40px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
          onClick={() => navigate('/coach-dashboard')}
        >
          <ArrowLeft size={16} /> {t('coach.backToConsole')}
        </button>

        {/* Global Feedback Banner */}
        {statusMessage.text && (
          <div className={`message-banner ${statusMessage.isError ? 'error' : 'success'}`}>
            {statusMessage.isError ? <AlertCircle size={20} /> : <Check size={20} />}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Client Profile Summary Header */}
        <div 
          className="card" 
          style={{ 
            marginBottom: '30px', 
            padding: '24px', 
            display: 'flex', 
            flexWrap: 'wrap', 
            alignItems: 'center', 
            justifyContent: 'space-between',
            gap: '20px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <div 
              style={{ 
                width: '60px', 
                height: '60px', 
                borderRadius: '50%', 
                background: 'linear-gradient(135deg, var(--accent-blue) 0%, #6366f1 100%)', 
                color: 'white', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                fontWeight: '700', 
                fontSize: '1.25rem' 
              }}
            >
              {clientInitials}
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800 }}>
                {client?.first_name} {client?.last_name}
              </h1>
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                {client?.email}
              </p>
              <div style={{ display: 'flex', gap: '15px', marginTop: '6px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                <span><strong>{t('auth.phone')}:</strong> {client?.phone || '--'}</span>
                <span><strong>{t('coach.joinedDate')}:</strong> {client?.created_at ? new Date(client.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short' }) : '--'}</span>
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <span className={`cd-status-badge`} style={{ 
              background: client?.account_status === 'active' ? 'rgba(16,185,129,0.15)' : client?.account_status === 'pending' ? 'rgba(234,179,8,0.15)' : 'rgba(239,68,68,0.15)',
              color: client?.account_status === 'active' ? '#10b981' : client?.account_status === 'pending' ? '#eab308' : '#ef4444',
              padding: '6px 14px',
              borderRadius: '20px',
              fontWeight: 'bold',
              fontSize: '0.85rem',
              border: '1px solid currentColor'
            }}>
              {client?.account_status ? client.account_status.toUpperCase() : 'PENDING'}
            </span>
            <div className="badge badge-active">
              {subscription.status === 'active' ? (lang === 'ar' ? 'نشط' : 'Subscribed') : (lang === 'ar' ? 'غير نشط' : 'No Subscription')}
            </div>
          </div>
        </div>

        {/* Section tabs */}
        <div className="co" style={{ marginBottom: '24px' }}>
          <div className="co-subtabs" role="tablist">
            {[
              ['profile', User, lang === 'ar' ? 'الملف والاشتراك' : 'Profile & plan'],
              ['workout', Dumbbell, lang === 'ar' ? 'التمارين' : 'Workout'],
              ['diet', Utensils, lang === 'ar' ? 'التغذية' : 'Diet'],
              ['progress', TrendingUp, lang === 'ar' ? 'التقدم' : 'Progress'],
              ['habits', ListChecks, lang === 'ar' ? 'العادات' : 'Habits'],
              ['intake', ClipboardList, lang === 'ar' ? 'الاستمارة' : 'Questionnaire'],
              ['messages', MessageSquare, lang === 'ar' ? 'الرسائل' : 'Messages'],
            ].map(([key, Icon, label]) => (
              <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>
                <Icon size={15} /> {label}
              </button>
            ))}
          </div>
        </div>

        {/* Plan Configuration Grid */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
          
          {tab === 'profile' && (<>
          {/* Client Account Status & Profile Details Card */}
          <div className="card" style={{ borderLeft: '4px solid var(--accent-blue-light)' }}>
            <h3 style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: '12px', marginBottom: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>{lang === 'ar' ? 'حالة تفعيل الحساب وتفاصيل الملف الشخصي' : 'Account Activation & Profile Details'}</span>
              <span className={`cd-status-badge`} style={{ 
                background: profileData.accountStatus === 'active' ? 'rgba(16,185,129,0.15)' : profileData.accountStatus === 'pending' ? 'rgba(234,179,8,0.15)' : 'rgba(239,68,68,0.15)',
                color: profileData.accountStatus === 'active' ? '#10b981' : profileData.accountStatus === 'pending' ? '#eab308' : '#ef4444',
                padding: '4px 10px',
                borderRadius: '20px',
                fontSize: '0.8rem',
                fontWeight: 'bold',
                border: '1px solid currentColor'
              }}>
                {profileData.accountStatus.toUpperCase()}
              </span>
            </h3>

            {/* Quick Status Action Buttons */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '20px', background: 'var(--bg-surface-raised)', padding: '12px', borderRadius: '8px', alignItems: 'center' }}>
              <span style={{ fontSize: '0.9rem', fontWeight: 600, display: 'flex', alignItems: 'center', marginRight: '10px', color: 'var(--text-secondary)' }}>
                {lang === 'ar' ? 'حالة تفعيل الحساب:' : 'Roster Status actions:'}
              </span>
              <button 
                type="button" 
                className="btn btn-success btn-small"
                onClick={() => handleUpdateClientStatus('active')}
                style={{ opacity: profileData.accountStatus === 'active' ? 1 : 0.6, background: '#10b981', color: '#fff', border: 'none' }}
              >
                {lang === 'ar' ? 'موافقة وتفعيل الحساب' : 'Approve & Activate'}
              </button>
              <button 
                type="button" 
                className="btn btn-warning btn-small"
                onClick={() => handleUpdateClientStatus('pending')}
                style={{ opacity: profileData.accountStatus === 'pending' ? 1 : 0.6, color: '#000', border: 'none' }}
              >
                {lang === 'ar' ? 'تعليق الطلب' : 'Set Pending'}
              </button>
              <button 
                type="button" 
                className="btn btn-danger btn-small"
                onClick={() => handleUpdateClientStatus('blocked')}
                style={{ opacity: profileData.accountStatus === 'blocked' ? 1 : 0.6, border: 'none' }}
              >
                {lang === 'ar' ? 'حظر الحساب' : 'Block Account'}
              </button>
              <button 
                type="button" 
                className="btn btn-secondary btn-small"
                onClick={() => handleUpdateClientStatus('rejected')}
                style={{ opacity: profileData.accountStatus === 'rejected' ? 1 : 0.6, border: 'none' }}
              >
                {lang === 'ar' ? 'رفض الطلب' : 'Reject Registration'}
              </button>
            </div>

            {/* Profile inputs grid */}
            <div className="form-row">
              <div className="form-group">
                <label>{t('auth.firstName')} *</label>
                <input 
                  type="text" 
                  className="form-input" 
                  required
                  value={profileData.firstName} 
                  onChange={e => handleProfileFieldChange('firstName', e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>{t('auth.lastName')} *</label>
                <input 
                  type="text" 
                  className="form-input" 
                  required
                  value={profileData.lastName} 
                  onChange={e => handleProfileFieldChange('lastName', e.target.value)}
                />
              </div>
            </div>

            <div className="form-row" style={{ marginTop: '10px' }}>
              <div className="form-group">
                <label>{t('auth.phone')} *</label>
                <input 
                  type="tel" 
                  className="form-input" 
                  required
                  value={profileData.phone} 
                  onChange={e => handleProfileFieldChange('phone', e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>{t('auth.gender')} *</label>
                <select 
                  className="form-input" 
                  required
                  value={profileData.gender} 
                  onChange={e => handleProfileFieldChange('gender', e.target.value)}
                >
                  <option value="male">{t('auth.male')}</option>
                  <option value="female">{t('auth.female')}</option>
                  <option value="other">{t('auth.other')}</option>
                </select>
              </div>
            </div>

            <div className="form-row" style={{ marginTop: '10px' }}>
              <div className="form-group">
                <label>{lang === 'ar' ? 'العمر' : 'Age'}</label>
                <input 
                  type="number" 
                  className="form-input" 
                  value={profileData.age} 
                  onChange={e => handleProfileFieldChange('age', e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>{lang === 'ar' ? 'البلد *' : 'Country *'}</label>
                <input 
                  type="text" 
                  className="form-input" 
                  required
                  value={profileData.country} 
                  onChange={e => handleProfileFieldChange('country', e.target.value)}
                />
              </div>
            </div>

            <div className="form-row" style={{ marginTop: '10px' }}>
              <div className="form-group">
                <label>{lang === 'ar' ? 'المدينة' : 'City'}</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={profileData.city} 
                  onChange={e => handleProfileFieldChange('city', e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>{lang === 'ar' ? 'تصنيفات العميل (فواصل مسافات)' : 'Client Tags (space-separated)'}</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="e.g. vip obesity hypertrophy"
                  value={profileData.clientTags} 
                  onChange={e => handleProfileFieldChange('clientTags', e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: '20px 0 10px' }}>
              <input 
                type="checkbox" 
                id="aiFeaturesEnabled"
                checked={profileData.aiFeaturesEnabled} 
                onChange={e => handleProfileFieldChange('aiFeaturesEnabled', e.target.checked)}
              />
              <label htmlFor="aiFeaturesEnabled" style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                {lang === 'ar' ? 'تمكين ميزات الذكاء الاصطناعي (AI Assistant)' : 'Authorize Gemini AI Assistant features'}
              </label>
            </div>

            <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end' }}>
              <button 
                type="button" 
                className="btn btn-primary"
                disabled={savingState.type === 'profile' && savingState.active}
                onClick={handleSaveProfileDetails}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
              >
                {savingState.type === 'profile' && savingState.active ? <Loader2 className="spinner" size={16} /> : <Save size={16} />}
                {lang === 'ar' ? 'حفظ تفاصيل العميل والحالة' : 'Save Details & Status'}
              </button>
            </div>
          </div>

          {/* 1. Subscription & General settings */}
          <div className="card">
            <h3 style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: '12px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
              {t('coach.subDetails')}
            </h3>
            
            <div className="form-row">
              <div className="form-group">
                <label>{t('coach.startDate')}</label>
                <input 
                  type="date" 
                  name="startDate"
                  className="form-input" 
                  value={subscription.startDate} 
                  onChange={handleSubscriptionChange}
                />
              </div>
              <div className="form-group">
                <label>{t('coach.endDate')}</label>
                <input 
                  type="date" 
                  name="endDate"
                  className="form-input" 
                  value={subscription.endDate} 
                  onChange={handleSubscriptionChange}
                />
              </div>
            </div>

            <div className="form-row" style={{ marginTop: '10px' }}>
              <div className="form-group">
                <label>{t('coach.subCycle')}</label>
                <select 
                  name="cycle"
                  className="form-input" 
                  value={subscription.cycle} 
                  onChange={handleSubscriptionChange}
                >
                  <option value="weekly">{t('coach.weekly')}</option>
                  <option value="monthly">{t('coach.monthly')}</option>
                  <option value="quarterly">{t('coach.quarterly')}</option>
                </select>
              </div>
              <div className="form-group">
                <label>{t('coach.status')}</label>
                <select 
                  name="status"
                  className="form-input" 
                  value={subscription.status} 
                  onChange={handleSubscriptionChange}
                >
                  <option value="active">{t('coach.active')}</option>
                  <option value="paused">{t('coach.paused')}</option>
                  <option value="inactive">{t('coach.inactive')}</option>
                </select>
              </div>
            </div>
          </div>

          </>)}

          {tab === 'workout' && (<>
          {/* 2. Workout Plan Builder */}
          <div className="card">
            <h3 style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: '12px', marginBottom: '20px' }}>
              {t('coach.workoutBuilder')}
            </h3>
            <TemplateBar type="workout" getPayload={getWorkoutTemplate} onLoad={applyWorkoutTemplate} defaultName={workoutCycleName} />

            <div className="form-row" style={{ marginBottom: '24px' }}>
              <div className="form-group">
                <label>{t('coach.trainingDaysPerWeek')}</label>
                <select 
                  className="form-input" 
                  value={trainingDaysPerWeek} 
                  onChange={handleTrainingDaysCountChange}
                >
                  <option value="1">1 Day</option>
                  <option value="2">2 Days</option>
                  <option value="3">3 Days</option>
                  <option value="4">4 Days</option>
                  <option value="5">5 Days</option>
                  <option value="6">6 Days</option>
                  <option value="7">7 Days</option>
                </select>
              </div>
              <div className="form-group">
                <label>{t('coach.cycleName')}</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={workoutCycleName} 
                  onChange={(e) => setWorkoutCycleName(e.target.value)}
                  placeholder="e.g. Strength Training, Hypertrophy Phase"
                />
              </div>
            </div>

            {/* Selected training days checkbox layout */}
            <div style={{ marginBottom: '24px' }}>
              <label style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '10px' }}>
                {t('coach.selectActiveDays')}
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '10px' }}>
                {WEEKDAYS.map(day => (
                  <label 
                    key={day} 
                    style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      gap: '8px', 
                      padding: '10px 14px', 
                      background: 'var(--bg-surface-raised)', 
                      borderRadius: '8px', 
                      border: selectedDays.includes(day) ? '1px solid var(--accent-blue-light)' : '1px solid var(--border-light)',
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    <input 
                      type="checkbox" 
                      checked={selectedDays.includes(day)} 
                      onChange={() => handleDayCheckboxChange(day)}
                    />
                    <span style={{ fontSize: '0.9rem', color: selectedDays.includes(day) ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                      {t('days.' + day, day)}
                    </span>
                  </label>
                ))}
              </div>
              <div style={{ marginTop: '10px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                {t('coach.restDaysLabel')} {WEEKDAYS.filter(d => !selectedDays.includes(d)).map(d => t('days.' + d, d)).join(', ') || t('coach.none')}
              </div>
            </div>

            {/* Individual Day exercise lists */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {WEEKDAYS.filter(day => selectedDays.includes(day)).map(day => (
                <div 
                  key={day} 
                  style={{ 
                    border: '1px solid var(--border-light)', 
                    borderRadius: '12px', 
                    padding: '18px', 
                    background: 'rgba(255,255,255,0.01)' 
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                    <h4 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--accent-blue-light)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Play size={16} fill="var(--accent-blue-light)" /> {t('days.' + day, day)}
                    </h4>
                    <button 
                      className="btn btn-secondary btn-small"
                      onClick={() => handleAddExercise(day)}
                    >
                      <PlusCircle size={14} /> {t('coach.addExercise')}
                    </button>
                  </div>

                  {/* Exercises mapping */}
                  {schedule[day]?.length === 0 ? (
                    <p style={{ margin: 0, padding: '12px 0', fontSize: '0.9rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                      {t('coach.noExercisesYet')}
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                      {schedule[day]?.map((ex, idx) => (
                        <div 
                          key={idx} 
                          style={{ 
                            background: 'var(--bg-surface-raised)', 
                            borderRadius: '8px', 
                            padding: '14px', 
                            borderLeft: '4px solid var(--accent-blue)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '12px'
                          }}
                        >
                          {/* Row 1: Basic details */}
                          <div className="exercise-editor-row">
                            <input 
                              type="text" 
                              placeholder={t('coach.videoTitle')}
                              className="form-input" 
                              style={{ minHeight: '38px', padding: '6px 10px' }}
                              value={ex.exercise_name} 
                              onChange={(e) => handleExerciseChange(day, idx, 'exercise_name', e.target.value)}
                            />
                            <input 
                              type="number" 
                              placeholder={t('dashboard.sets')}
                              className="form-input" 
                              style={{ minHeight: '38px', padding: '6px 10px' }}
                              value={ex.sets} 
                              onChange={(e) => handleExerciseChange(day, idx, 'sets', e.target.value)}
                            />
                            <input 
                              type="number" 
                              placeholder={t('dashboard.reps')}
                              className="form-input" 
                              style={{ minHeight: '38px', padding: '6px 10px' }}
                              value={ex.reps} 
                              onChange={(e) => handleExerciseChange(day, idx, 'reps', e.target.value)}
                            />
                            <input 
                              type="number" 
                              placeholder={t('dashboard.rest')}
                              className="form-input" 
                              style={{ minHeight: '38px', padding: '6px 10px' }}
                              value={ex.rest_seconds} 
                              onChange={(e) => handleExerciseChange(day, idx, 'rest_seconds', e.target.value)}
                            />
                            <button 
                              className="btn btn-secondary" 
                              style={{ border: 'none', background: 'transparent', minHeight: '38px', width: '38px', padding: 0, color: 'var(--danger)' }}
                              onClick={() => handleRemoveExercise(day, idx)}
                            >
                              <Trash size={16} />
                            </button>
                          </div>

                          {/* Row 2: Notes & Video helper */}
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', justifyContent: 'space-between' }}>
                            <input 
                              type="text" 
                              placeholder={t('coach.notesPlaceholder')}
                              className="form-input" 
                              style={{ minHeight: '38px', padding: '6px 10px', flex: 1 }}
                              value={ex.notes || ''} 
                              onChange={(e) => handleExerciseChange(day, idx, 'notes', e.target.value)}
                            />
                            
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              {ex.video_url ? (
                                <div style={{ fontSize: '0.85rem', color: 'var(--accent-green)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <Check size={14} /> {t('coach.videoReady')}
                                </div>
                              ) : (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <input 
                                    type="file" 
                                    accept="video/*" 
                                    id={`upload-file-${day}-${idx}`}
                                    style={{ display: 'none' }}
                                    onChange={(e) => handleVideoUpload(day, idx, e.target.files[0])}
                                  />
                                  <label 
                                    htmlFor={`upload-file-${day}-${idx}`}
                                    className="btn btn-secondary btn-small"
                                    style={{ margin: 0, cursor: 'pointer' }}
                                  >
                                    {savingState.type === `upload-${day}-${idx}` ? (
                                      <>
                                        <Loader2 size={14} className="spinner" /> {t('coach.uploading')}
                                      </>
                                    ) : t('coach.uploadBtn')}
                                  </label>
                                </div>
                              )}
                              {/* Single URL input kept outside the condition so it stays mounted (and focused) while typing */}
                              <input
                                type="text"
                                className="form-input"
                                style={{ minHeight: '32px', padding: '4px 8px', fontSize: '0.8rem', width: '120px' }}
                                value={ex.video_url || ''}
                                onChange={(e) => handleExerciseChange(day, idx, 'video_url', e.target.value)}
                                placeholder={t('coach.youtubePlaceholder')}
                              />
                            </div>
                          </div>

                          {/* Video Link Preview */}
                          {ex.video_url && (
                            <div style={{ fontSize: '0.8rem', background: 'rgba(0,0,0,0.2)', padding: '6px 12px', borderRadius: '6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              <strong>{t('coach.attachedDemo')}</strong> <a href={ex.video_url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent-blue-light)' }}>{ex.video_url}</a>
                            </div>
                          )}

                        </div>
                      ))}
                    </div>
                  )}

                </div>
              ))}
            </div>

            <div className="action-bar" style={{ marginTop: '24px', display: 'flex', gap: '12px' }}>
              <button 
                className="btn btn-primary" 
                onClick={handleSaveWorkoutPlan}
                disabled={savingState.active}
              >
                {savingState.type === 'workout' ? <Loader2 size={16} className="spinner" /> : <Save size={16} />}
                {t('coach.saveWorkoutPlan')}
              </button>
              <button 
                className="btn btn-secondary" 
                onClick={handleResetWorkout}
              >
                <RefreshCw size={16} /> {t('coach.resetExercises')}
              </button>
            </div>
          </div>

          </>)}

          {tab === 'diet' && (<>
          {/* 3. Diet Plan Builder */}
          <div className="card">
            <h3 style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: '12px', marginBottom: '20px' }}>
              {t('coach.dietBuilder')}
            </h3>
            <TemplateBar type="diet" getPayload={getDietTemplate} onLoad={applyDietTemplate} defaultName={dietTitle} />

            <div className="form-row" style={{ marginBottom: '20px' }}>
              <div className="form-group">
                <label>{t('coach.planTitle')}</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={dietTitle} 
                  onChange={(e) => setDietTitle(e.target.value)}
                  placeholder={t('coach.dietTitlePlaceholder')}
                />
              </div>
              <div className="form-group">
                <label>{t('coach.totalCalories')}</label>
                <input 
                  type="number" 
                  className="form-input" 
                  value={dietCalories} 
                  onChange={(e) => setDietCalories(e.target.value)}
                />
              </div>
            </div>

            {/* Meals collection */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', marginBottom: '20px' }}>
              <label style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                {t('coach.scheduledMeals')}
              </label>
              
              {meals.length === 0 ? (
                <p style={{ padding: '20px', background: 'var(--bg-surface-raised)', borderRadius: '8px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  {t('coach.noMealsYet')}
                </p>
              ) : (
                meals.map((meal, idx) => (
                  <div 
                    key={idx}
                    style={{ 
                      background: 'var(--bg-surface-raised)', 
                      border: '1px solid var(--border-light)', 
                      borderRadius: '8px', 
                      padding: '16px' 
                    }}
                  >
                    <div className="meal-editor-row">
                      <input 
                        type="text" 
                        placeholder={t('coach.mealNamePlaceholder')}
                        className="form-input" 
                        value={meal.name}
                        onChange={(e) => handleMealChange(idx, 'name', e.target.value)}
                      />
                      <input 
                        type="number" 
                        placeholder={t('coach.calories')}
                        className="form-input" 
                        value={meal.calories}
                        onChange={(e) => handleMealChange(idx, 'calories', e.target.value)}
                      />
                      <button 
                        className="btn btn-secondary" 
                        style={{ border: 'none', background: 'transparent', padding: 0, color: 'var(--danger)' }}
                        onClick={() => handleRemoveMeal(idx)}
                      >
                        <Trash size={16} />
                      </button>
                    </div>
                    
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '10px' }}>
                      <textarea 
                        placeholder={t('coach.mealIngredientsPlaceholder')}
                        className="form-input" 
                        rows="2"
                        style={{ resize: 'vertical', fontFamily: 'monospace' }}
                        value={meal.ingredients || ''}
                        onChange={(e) => handleMealChange(idx, 'ingredients', e.target.value)}
                      />
                      <textarea 
                        placeholder={t('coach.mealDescPlaceholder')}
                        className="form-input" 
                        rows="2"
                        style={{ resize: 'vertical' }}
                        value={meal.description}
                        onChange={(e) => handleMealChange(idx, 'description', e.target.value)}
                      />
                    </div>

                    {/* Live Nutrition calculator facts */}
                    {(meal.ingredients || meal.calories) && (
                      <div style={{ padding: '12px', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-light)', borderRadius: '8px', fontSize: '0.85rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', fontWeight: 'bold' }}>
                          <span>{t('coach.calories')}: <strong style={{ color: 'var(--accent-blue-light)' }}>{meal.calories || 0} kcal</strong></span>
                          <span>{t('coach.protein')}: <strong style={{ color: 'var(--accent-green)' }}>{meal.protein || 0}g</strong></span>
                          <span>{t('coach.carbs')}: <strong style={{ color: '#fbbf24' }}>{meal.carbs || 0}g</strong></span>
                          <span>{t('coach.fats')}: <strong style={{ color: '#ef4444' }}>{meal.fats || 0}g</strong></span>
                          <span>{t('coach.fiber')}: <strong>{meal.fiber || 0}g</strong></span>
                        </div>
                        {meal.micros && (
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '4px', marginTop: '8px', color: 'var(--text-muted)', fontSize: '0.75rem', borderTop: '1px dashed rgba(255,255,255,0.05)', paddingTop: '8px' }}>
                            <span>{t('coach.sodium')}: {meal.micros.sodium || 0}mg</span>
                            <span>{t('coach.potassium')}: {meal.micros.potassium || 0}mg</span>
                            <span>{t('coach.calcium')}: {meal.micros.calcium || 0}mg</span>
                            <span>{t('coach.iron')}: {meal.micros.iron || 0}mg</span>
                            <span>{t('coach.magnesium')}: {meal.micros.magnesium || 0}mg</span>
                            <span>{t('coach.zinc')}: {meal.micros.zinc || 0}mg</span>
                            <span>{t('coach.vitamin_c')}: {meal.micros.vitamin_c || 0}mg</span>
                          </div>
                        )}
                        {meal.error && <small style={{ color: 'var(--danger)', display: 'block', marginTop: '6px' }}>{meal.error}</small>}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="action-bar" style={{ display: 'flex', gap: '12px' }}>
              <button className="btn btn-secondary" onClick={handleAddMeal}>
                <PlusCircle size={16} /> {t('coach.addMeal')}
              </button>
              <button 
                className="btn btn-primary" 
                onClick={handleSaveDietPlan}
                disabled={savingState.active}
              >
                {savingState.type === 'diet' ? <Loader2 size={16} className="spinner" /> : <Save size={16} />}
                {t('coach.saveDietPlan')}
              </button>
              <button className="btn btn-secondary" onClick={handleClearDiet}>
                <RefreshCw size={16} /> {t('coach.resetDiet')}
              </button>
            </div>
          </div>

          </>)}

          {tab === 'profile' && (<>
          {/* 4. Notes & Long Term Goals */}
          <div className="card">
            <h3 style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: '12px', marginBottom: '20px' }}>
              {t('coach.nutritionNotes')}
            </h3>
            <textarea 
              name="nutritionPlan"
              className="form-input" 
              rows="4" 
              style={{ resize: 'vertical', marginBottom: '24px' }}
              placeholder={t('coach.nutritionNotesPlaceholder')}
              value={subscription.nutritionPlan}
              onChange={handleSubscriptionChange}
            />

            <h3 style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: '12px', marginBottom: '20px' }}>
              {t('coach.trainingGoals')}
            </h3>
            <textarea 
              name="trainingGoals"
              className="form-input" 
              rows="3" 
              style={{ resize: 'vertical' }}
              placeholder={t('coach.trainingGoalsPlaceholder')}
              value={subscription.trainingGoals}
              onChange={handleSubscriptionChange}
            />
          </div>

          {/* Save Action Bar */}
          <div style={{ display: 'flex', gap: '15px', marginTop: '10px' }}>
            <button 
              className="btn btn-primary" 
              style={{ padding: '1rem 3rem' }}
              onClick={handleApplyChanges}
              disabled={savingState.active}
            >
              {savingState.type === 'all' ? <Loader2 size={16} className="spinner" /> : <Check size={16} />}
              {t('coach.saveAllProfile')}
            </button>
            <button className="btn btn-secondary" onClick={() => navigate('/coach-dashboard')}>
              {t('player.back') || 'Cancel'}
            </button>
          </div>
          </>)}

          {tab === 'progress' && <ProgressView clientId={clientId} isCoach />}
          {tab === 'habits' && <HabitsEditor clientId={clientId} />}
          {tab === 'intake' && <IntakeView clientId={clientId} />}
          {tab === 'messages' && (
            <div className="co">
              <Chat role="coach" clientId={clientId} title={`${client?.first_name || ''} ${client?.last_name || ''}`.trim() || client?.email} subtitle={client?.email} />
            </div>
          )}

        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmModal.show && (
        <div 
          style={{ 
            position: 'fixed', 
            top: 0, 
            left: 0, 
            right: 0, 
            bottom: 0, 
            background: 'rgba(2, 6, 23, 0.75)', 
            backdropFilter: 'blur(4px)', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            zIndex: 1000,
            padding: '20px'
          }}
        >
          <div 
            className="card animate-fade-in-up" 
            style={{ 
              maxWidth: '450px', 
              width: '100%', 
              boxShadow: 'var(--card-shadow)', 
              border: '1px solid var(--border-accent)' 
            }}
          >
            <h3 style={{ marginTop: 0, marginBottom: '12px' }}>{confirmModal.title}</h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>{confirmModal.message}</p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button 
                className="btn btn-secondary" 
                onClick={() => setConfirmModal(prev => ({ ...prev, show: false }))}
              >
                {t('player.back') || 'Cancel'}
              </button>
              <button 
                className="btn btn-primary" 
                onClick={confirmModal.onConfirm}
              >
                {t('coach.ok') || 'OK'}
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        /* Custom Coach Client Manager Styles */
        .exercise-editor-row {
          display: grid;
          grid-template-columns: 3fr 1fr 1fr 1fr 40px;
          gap: 10px;
          align-items: center;
        }

        @media (max-width: 768px) {
          .exercise-editor-row {
            grid-template-columns: 1.5fr 1fr 1fr 1fr;
            gap: 8px;
          }
          .exercise-editor-row button {
            grid-column: span 4;
            width: 100% !important;
            margin-top: 4px;
            background: var(--danger-bg) !important;
            border: 1px solid rgba(239, 68, 68, 0.2) !important;
            border-radius: var(--radius-sm);
            padding: 8px !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
          }
        }

        @media (max-width: 480px) {
          .exercise-editor-row {
            grid-template-columns: 1fr 1fr;
            gap: 6px;
          }
          .exercise-editor-row input:first-of-type {
            grid-column: span 2;
          }
          .exercise-editor-row button {
            grid-column: span 2;
          }
        }

        .meal-editor-row {
          display: grid;
          grid-template-columns: 2fr 1fr 40px;
          gap: 12px;
          margin-bottom: 10px;
        }

        @media (max-width: 480px) {
          .meal-editor-row {
            grid-template-columns: 1fr;
            gap: 8px;
          }
          .meal-editor-row button {
            width: 100% !important;
            padding: 8px !important;
            background: var(--danger-bg) !important;
            border: 1px solid rgba(239, 68, 68, 0.2) !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
          }
        }
      `}</style>

    </div>
  );
}
