/**
 * Onboarding questionnaire: <IntakeForm token onSaved /> for the client,
 * <IntakeView clientId /> for the coach.
 */
import React, { useEffect, useState } from 'react';
import { ClipboardList, Save, Target, Dumbbell, Utensils, HeartPulse, Moon } from 'lucide-react';
import api from '../../services/api';
import { useL, Skeleton, Empty, errorText } from './shared';

export const useIntakeLabels = () => {
  const L = useL();
  return {
    goal: { lose_fat: L('Lose fat', 'خسارة دهون'), build_muscle: L('Build muscle', 'بناء عضلات'), recomp: L('Recomposition', 'إعادة تشكيل الجسم'), performance: L('Performance', 'أداء رياضي'), health: L('General health', 'صحة عامة') },
    experience: { beginner: L('Beginner', 'مبتدئ'), intermediate: L('Intermediate', 'متوسط'), advanced: L('Advanced', 'متقدم') },
    activity_level: { sedentary: L('Sedentary (desk job)', 'خامل (عمل مكتبي)'), light: L('Lightly active', 'نشاط خفيف'), moderate: L('Moderately active', 'نشاط متوسط'), very_active: L('Very active', 'نشاط عالي') },
    training_location: { gym: L('Gym', 'جيم'), home: L('Home', 'البيت'), both: L('Both', 'الاثنين') },
    diet_style: { no_preference: L('No preference', 'بدون تفضيل'), high_protein: L('High protein', 'بروتين عالي'), vegetarian: L('Vegetarian', 'نباتي'), vegan: L('Vegan', 'نباتي صرف'), keto: L('Keto', 'كيتو'), intermittent_fasting: L('Intermittent fasting', 'صيام متقطع') },
    equipment: { full_gym: L('Full gym', 'جيم كامل'), dumbbells: L('Dumbbells', 'دمبلز'), barbell: L('Barbell', 'بار'), bands: L('Resistance bands', 'أستك مقاومة'), kettlebell: L('Kettlebell', 'كيتل بل'), pullup_bar: L('Pull-up bar', 'عقلة'), bench: L('Bench', 'بنش'), none: L('No equipment', 'بدون أدوات') },
    gender: { male: L('Male', 'ذكر'), female: L('Female', 'أنثى') },
    fields: {
      current_weight: L('Current weight (kg)', 'الوزن الحالي (كجم)'), target_weight: L('Target weight (kg)', 'الوزن المستهدف (كجم)'), height: L('Height (cm)', 'الطول (سم)'), age: L('Age', 'السن'),
      days_per_week: L('Training days / week', 'أيام التمرين / أسبوع'), session_minutes: L('Minutes per session', 'دقائق التمرين'), meals_per_day: L('Meals per day', 'عدد الوجبات'), sleep_hours: L('Sleep (hours)', 'النوم (ساعات)'), water_liters: L('Water (liters / day)', 'المياه (لتر / يوم)'),
      injuries: L('Injuries or pain', 'إصابات أو آلام'), medical_conditions: L('Medical conditions', 'حالات مرضية'), medications: L('Medications', 'أدوية'), allergies: L('Food allergies', 'حساسية طعام'),
      disliked_foods: L('Foods you dislike', 'أكلات لا تحبها'), favorite_foods: L('Favourite foods', 'أكلاتك المفضلة'), schedule_notes: L('Work & daily schedule', 'مواعيد الشغل واليوم'), motivation: L('Why now? What is your motivation?', 'ليه دلوقتي؟ إيه دافعك؟'), previous_coaching: L('Previous diets / coaching', 'أنظمة أو متابعات سابقة'), notes: L('Anything else for your coach', 'أي حاجة تانية للكوتش')
    }
  };
};

const EMPTY = { goal: '', gender: '', experience: '', activity_level: '', training_location: '', diet_style: '', equipment: [], consent: false };

const Choice = ({ options, value, onChange, multi = false }) => (
  <div className="co-choice">
    {Object.entries(options).map(([k, label]) => {
      const on = multi ? (value || []).includes(k) : value === k;
      return (
        <button key={k} type="button" className={`co-choice-btn ${on ? 'active' : ''}`} aria-pressed={on}
          onClick={() => onChange(multi ? (on ? value.filter((x) => x !== k) : [...(value || []), k]) : (on ? '' : k))}>{label}</button>
      );
    })}
  </div>
);

export const IntakeForm = ({ token, onSaved, submitLabel }) => {
  const L = useL();
  const T = useIntakeLabels();
  const cfg = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.get('/api/intake/me', cfg)
      .then((r) => setForm({ ...EMPTY, ...(r.data.intake || {}), consent: !!r.data.intake?.consent }))
      .catch((e) => setError(errorText(e, L('Could not load the form.', 'تعذر تحميل الاستمارة.'))));
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!form) return error ? <div className="aic-error">{error}</div> : <Skeleton lines={6} />;
  const set = (k) => (v) => { setForm((f) => ({ ...f, [k]: v })); setSaved(false); };
  const num = (k, step = 1) => (
    <label className="co-field">
      <span className="co-label">{T.fields[k]}</span>
      <input className="aic-input" type="number" inputMode="decimal" step={step} value={form[k] ?? ''} onChange={(e) => set(k)(e.target.value)} />
    </label>
  );
  const text = (k, rows = 2) => (
    <label className="co-field">
      <span className="co-label">{T.fields[k]}</span>
      <textarea className="aic-input" rows={rows} maxLength={2000} value={form[k] || ''} onChange={(e) => set(k)(e.target.value)} />
    </label>
  );

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.goal) return setError(L('Choose your main goal.', 'اختر هدفك الأساسي.'));
    if (!form.consent) return setError(L('Please confirm the health information is accurate.', 'من فضلك أكّد أن المعلومات الصحية صحيحة.'));
    setSaving(true);
    try {
      const r = await api.put('/api/intake/me', form, cfg);
      setSaved(true);
      onSaved?.(r.data.intake);
    } catch (err) {
      setError(errorText(err, L('Could not save.', 'تعذر الحفظ.')));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="co" onSubmit={submit} noValidate>
      <div className="co-card stack">
        <h3 className="co-section-title"><Target size={18} /> {L('Your goal', 'هدفك')}</h3>
        <Choice options={T.goal} value={form.goal} onChange={set('goal')} />
        <div className="co-grid-4">
          {num('current_weight', 0.1)}{num('target_weight', 0.1)}{num('height')}{num('age')}
        </div>
        <span className="co-label">{L('Gender', 'النوع')}</span>
        <Choice options={T.gender} value={form.gender} onChange={set('gender')} />
        {text('motivation')}
      </div>

      <div className="co-card stack">
        <h3 className="co-section-title"><Dumbbell size={18} /> {L('Training', 'التمرين')}</h3>
        <span className="co-label">{L('Experience', 'الخبرة')}</span>
        <Choice options={T.experience} value={form.experience} onChange={set('experience')} />
        <span className="co-label">{L('Where do you train?', 'بتتمرن فين؟')}</span>
        <Choice options={T.training_location} value={form.training_location} onChange={set('training_location')} />
        <span className="co-label">{L('Equipment you have', 'الأدوات المتاحة')}</span>
        <Choice options={T.equipment} value={form.equipment} onChange={set('equipment')} multi />
        <div className="co-grid-2">{num('days_per_week')}{num('session_minutes', 5)}</div>
      </div>

      <div className="co-card stack">
        <h3 className="co-section-title"><Utensils size={18} /> {L('Nutrition', 'التغذية')}</h3>
        <span className="co-label">{L('Diet style', 'نظام الأكل')}</span>
        <Choice options={T.diet_style} value={form.diet_style} onChange={set('diet_style')} />
        <div className="co-grid-2">{num('meals_per_day')}{num('water_liters', 0.5)}</div>
        <div className="co-grid-2">{text('favorite_foods')}{text('disliked_foods')}</div>
        {text('allergies')}
      </div>

      <div className="co-card stack">
        <h3 className="co-section-title"><HeartPulse size={18} /> {L('Health & lifestyle', 'الصحة ونمط الحياة')}</h3>
        <span className="co-label">{L('Activity level', 'مستوى النشاط')}</span>
        <Choice options={T.activity_level} value={form.activity_level} onChange={set('activity_level')} />
        <div className="co-grid-2">{num('sleep_hours', 0.5)}<div /></div>
        <div className="co-grid-2">{text('injuries')}{text('medical_conditions')}</div>
        <div className="co-grid-2">{text('medications')}{text('previous_coaching')}</div>
        {text('schedule_notes')}
        {text('notes', 3)}
        <label className="co-check">
          <input type="checkbox" checked={form.consent} onChange={(e) => set('consent')(e.target.checked)} />
          <span>{L('I confirm this information is accurate and I will tell my coach about any health changes.', 'أؤكد أن هذه المعلومات صحيحة وسأبلغ الكوتش بأي تغييرات صحية.')}</span>
        </label>
      </div>

      {error && <div className="aic-error" role="alert">{error}</div>}
      <button type="submit" className="aic-btn aic-btn-primary aic-btn-block" disabled={saving}>
        <Save size={16} /> {saving ? L('Saving…', 'جارِ الحفظ…') : saved ? L('Saved ✓', 'تم الحفظ ✓') : submitLabel || L('Save', 'حفظ')}
      </button>
    </form>
  );
};

/** Coach: read-only view of a client's questionnaire. */
export const IntakeView = ({ clientId }) => {
  const L = useL();
  const T = useIntakeLabels();
  const [intake, setIntake] = useState(undefined);
  useEffect(() => {
    api.get(`/api/intake/client/${clientId}`).then((r) => setIntake(r.data.intake)).catch(() => setIntake(null));
  }, [clientId]);
  if (intake === undefined) return <Skeleton lines={5} />;
  if (!intake) return <Empty icon={ClipboardList} title={L('No questionnaire yet', 'لا توجد استمارة بعد')} text={L('The client has not filled in the onboarding form.', 'العميل لم يملأ استمارة البداية بعد.')} />;

  const pick = (group, v) => (v ? T[group][v] || v : null);
  const rows = (pairs) => pairs.filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length));
  const block = (icon, title, pairs) => {
    const list = rows(pairs);
    if (!list.length) return null;
    const Icon = icon;
    return (
      <div className="co-card stack">
        <h3 className="co-section-title"><Icon size={18} /> {title}</h3>
        <dl className="co-dl">
          {list.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{Array.isArray(v) ? v.join(' · ') : String(v)}</dd></React.Fragment>)}
        </dl>
      </div>
    );
  };
  const F = T.fields;
  return (
    <div className="co">
      <p className="co-small">{L('Submitted', 'أُرسلت')} {L.date(intake.submitted_at)}{intake.updated_at && intake.updated_at !== intake.submitted_at ? ` · ${L('updated', 'حُدّثت')} ${L.date(intake.updated_at)}` : ''}</p>
      {block(Target, L('Goal', 'الهدف'), [[L('Main goal', 'الهدف الأساسي'), pick('goal', intake.goal)], [L('Gender', 'النوع'), pick('gender', intake.gender)], [F.age, intake.age], [F.height, intake.height], [F.current_weight, intake.current_weight], [F.target_weight, intake.target_weight], [F.motivation, intake.motivation]])}
      {block(Dumbbell, L('Training', 'التمرين'), [[L('Experience', 'الخبرة'), pick('experience', intake.experience)], [L('Location', 'المكان'), pick('training_location', intake.training_location)], [L('Equipment', 'الأدوات'), (intake.equipment || []).map((e) => T.equipment[e] || e)], [F.days_per_week, intake.days_per_week], [F.session_minutes, intake.session_minutes]])}
      {block(Utensils, L('Nutrition', 'التغذية'), [[L('Diet style', 'نظام الأكل'), pick('diet_style', intake.diet_style)], [F.meals_per_day, intake.meals_per_day], [F.water_liters, intake.water_liters], [F.favorite_foods, intake.favorite_foods], [F.disliked_foods, intake.disliked_foods], [F.allergies, intake.allergies]])}
      {block(HeartPulse, L('Health', 'الصحة'), [[F.injuries, intake.injuries], [F.medical_conditions, intake.medical_conditions], [F.medications, intake.medications]])}
      {block(Moon, L('Lifestyle', 'نمط الحياة'), [[L('Activity level', 'مستوى النشاط'), pick('activity_level', intake.activity_level)], [F.sleep_hours, intake.sleep_hours], [F.schedule_notes, intake.schedule_notes], [F.previous_coaching, intake.previous_coaching], [F.notes, intake.notes]])}
    </div>
  );
};
