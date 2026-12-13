import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Sparkles, ChefHat, ArrowLeftRight, BookMarked, Lock, Check, Clock, Lightbulb, Info,
  RefreshCw, Bookmark, Trash2, Search, Cpu, ChevronDown, ChevronUp, ShoppingCart, Utensils, Camera
} from 'lucide-react';
import api from '../../services/api';
import './ai-coach.css';
import { ShoppingList, EatingOut, MealPhoto } from '../coaching/AiTools';

const kcal = (p, c, f) => Math.round((+p || 0) * 4 + (+c || 0) * 4 + (+f || 0) * 9);
const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'];
const MACROS = [
  { key: 'protein', cls: 'c-protein' },
  { key: 'carbs', cls: 'c-carbs' },
  { key: 'fats', cls: 'c-fats' }
];

/* ---------- small building blocks ---------- */

const StatusPill = ({ status, t }) => {
  if (!status) return null;
  if (!status.enabled) return <span className="aic-pill off"><span className="dot" />{t('aiCoach.statusDisabled')}</span>;
  if (status.ai?.available) return <span className="aic-pill online"><span className="dot" />{t('aiCoach.statusOnline')}</span>;
  return <span className="aic-pill engine"><span className="dot" />{t('aiCoach.statusEngine')}</span>;
};

const LoadingSteps = ({ t }) => {
  const steps = t('aiCoach.builder.steps', { returnObjects: true });
  const list = Array.isArray(steps) ? steps : [];
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((x) => Math.min(x + 1, list.length - 1)), 700);
    return () => clearInterval(id);
  }, [list.length]);
  return (
    <div className="aic-card aic-loading" aria-live="polite">
      <h3>{t('aiCoach.builder.generating')}</h3>
      <div className="aic-steps">
        {list.map((s, idx) => (
          <div key={s} className={`aic-step ${idx < i ? 'done' : idx === i ? 'now' : ''}`}>
            <span className="b">{idx < i && <Check size={12} />}</span>{s}
          </div>
        ))}
      </div>
      <div className="aic-skel" style={{ width: '70%', marginTop: '0.75rem' }} />
      <div className="aic-skel" style={{ width: '90%' }} />
      <div className="aic-skel" style={{ width: '55%' }} />
    </div>
  );
};

const MacroCompare = ({ target, totals, t }) => {
  const items = [
    ...MACROS.map((m) => ({ ...m, label: t(`aiCoach.builder.${m.key}`), v: totals[m.key], tg: target[m.key], unit: t('aiCoach.builder.grams') })),
    { key: 'calories', cls: 'c-kcal', label: t('aiCoach.builder.calories'), v: totals.calories, tg: target.calories, unit: t('aiCoach.builder.kcal') }
  ];
  return (
    <div className="aic-macro-compare">
      {items.map((m) => {
        const pct = m.tg ? Math.min(100, Math.round((m.v / m.tg) * 100)) : m.v ? 100 : 0;
        return (
          <div className="aic-mc" key={m.key}>
            <div className="l"><i className={m.cls} />{m.label}</div>
            <div className="v">{Math.round(m.v)}<small> {m.unit}</small></div>
            <div className="t">{t('aiCoach.result.target')}: {Math.round(m.tg)} {m.unit}</div>
            <div className="bar"><span className={m.cls} style={{ width: `${pct}%` }} /></div>
          </div>
        );
      })}
    </div>
  );
};

const RecipeView = ({ recipe, t, isAr, onSave, saved, saving, onRegenerate, regenerating, onSwap }) => {
  const name = (i) => (isAr ? i.name_ar || i.name : i.name);
  const notice = recipe.notice === 'credits_exhausted'
    ? t('aiCoach.result.noticeCredits')
    : recipe.source === 'engine' && recipe.notice ? t('aiCoach.result.noticeOffline') : null;
  return (
    <div className="aic-card">
      {notice && <div className="aic-notice" style={{ marginBottom: '1rem' }}><Info size={16} />{notice}</div>}
      <div className="aic-recipe-head">
        <div style={{ minWidth: 0, flex: '1 1 260px' }}>
          <div className="aic-badges">
            {recipe.source === 'ai'
              ? <span className="aic-badge ai"><Sparkles size={12} />{t('aiCoach.result.byAi')}</span>
              : <span className="aic-badge engine"><Cpu size={12} />{t('aiCoach.result.byEngine')}</span>}
            <span className="aic-badge good"><Check size={12} />{t('aiCoach.result.accuracy', { value: recipe.accuracy })}</span>
            {recipe.prep_minutes ? <span className="aic-badge"><Clock size={12} />{t('aiCoach.result.prep', { min: recipe.prep_minutes })}</span> : null}
            {recipe.meal_type && <span className="aic-badge">{t(`aiCoach.builder.types.${recipe.meal_type}`)}</span>}
          </div>
          <h3>{recipe.meal_name}</h3>
          {recipe.description && <p>{recipe.description}</p>}
        </div>
        {(onSave || onRegenerate) && (
          <div className="aic-recipe-actions">
            {onRegenerate && (
              <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" onClick={onRegenerate} disabled={regenerating}>
                <RefreshCw size={14} />{t('aiCoach.builder.regenerate')}
              </button>
            )}
            {onSave && (
              <button type="button" className="aic-btn aic-btn-primary aic-btn-sm" onClick={onSave} disabled={saved || saving}>
                {saved ? <Check size={14} /> : <Bookmark size={14} />}
                {saved ? t('aiCoach.result.saved') : t('aiCoach.result.save')}
              </button>
            )}
          </div>
        )}
      </div>

      {recipe.target && recipe.totals && <MacroCompare target={recipe.target} totals={recipe.totals} t={t} />}

      <div className="aic-cols">
        <div>
          <span className="aic-section-label">{t('aiCoach.result.ingredients')}</span>
          <ul className="aic-ing">
            {recipe.ingredients.map((i, idx) => (
              <li key={`${i.food_id || i.name}-${idx}`}>
                <span className="g">{i.grams != null ? `${i.grams} ${t('aiCoach.builder.grams')}` : '—'}</span>
                <span className="n">
                  <strong>{name(i)}</strong>
                  {i.calories != null && (
                    <small>{i.calories} {t('aiCoach.builder.kcal')} · P {Math.round(i.protein)} · C {Math.round(i.carbs)} · F {Math.round(i.fats)}</small>
                  )}
                </span>
                {onSwap && i.grams ? (
                  <button type="button" className="aic-icon-btn" onClick={() => onSwap(i)} title={t('aiCoach.result.swap')}>
                    <ArrowLeftRight size={13} /><span>{t('aiCoach.result.swap')}</span>
                  </button>
                ) : <span />}
              </li>
            ))}
          </ul>
        </div>
        <div>
          {recipe.instructions?.length > 0 && (
            <>
              <span className="aic-section-label">{t('aiCoach.result.method')}</span>
              <ol className="aic-method">
                {recipe.instructions.map((s, idx) => <li key={idx}>{s}</li>)}
              </ol>
            </>
          )}
          {recipe.coach_tip && (
            <div className="aic-tip"><Lightbulb size={18} /><div><strong>{t('aiCoach.result.coachTip')}</strong>{recipe.coach_tip}</div></div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ---------- Meal builder ---------- */

const MealBuilder = ({ status, t, isAr, onCredits, onSaved, onSwap }) => {
  const meals = status?.meals || [];
  const [source, setSource] = useState(meals.length ? `meal-${meals[0].id}` : 'custom');
  const [macros, setMacros] = useState(() =>
    meals.length ? { protein: meals[0].protein, carbs: meals[0].carbs, fats: meals[0].fats } : { protein: 40, carbs: 50, fats: 15 }
  );
  const [mealType, setMealType] = useState(meals[0]?.meal_type || 'lunch');
  const [exclude, setExclude] = useState('');
  const [style, setStyle] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [recipe, setRecipe] = useState(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const resultRef = useRef(null);

  const pickMeal = (m) => {
    setSource(`meal-${m.id}`);
    setMacros({ protein: m.protein, carbs: m.carbs, fats: m.fats });
    setMealType(m.meal_type);
  };

  const total = kcal(macros.protein, macros.carbs, macros.fats);

  const generate = async (e) => {
    e?.preventDefault();
    const p = parseFloat(macros.protein) || 0, c = parseFloat(macros.carbs) || 0, f = parseFloat(macros.fats) || 0;
    if (p < 0 || c < 0 || f < 0 || p + c + f < 10) { setError(t('aiCoach.builder.invalid')); return; }
    setError('');
    setLoading(true);
    setSaved(false);
    try {
      const res = await api.post('/api/ai/generate-recipe', {
        protein: p, carbs: c, fats: f, mealType,
        exclude: exclude.split(/[,،]/).map((s) => s.trim()).filter(Boolean),
        style: style.trim(),
        language: isAr ? 'ar' : 'en'
      });
      setRecipe(res.data.data);
      if (res.data.credits) onCredits(res.data.credits);
      if (window.innerWidth < 1100) setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (err) {
      setError(err.response?.data?.message || t('aiCoach.builder.error'));
    } finally {
      setLoading(false);
    }
  };

  const save = async () => {
    if (!recipe) return;
    setSaving(true);
    try {
      await api.post('/api/ai/my-recipes', { recipe });
      setSaved(true);
      onSaved();
    } catch (err) {
      setError(err.response?.data?.message || t('aiCoach.builder.error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="aic-grid">
      <form className="aic-card" onSubmit={generate}>
        <span className="aic-section-label">{t('aiCoach.builder.startFrom')}</span>
        {meals.length ? (
          <div className="aic-chips">
            {meals.map((m) => (
              <button type="button" key={m.id} className={`aic-chip ${source === `meal-${m.id}` ? 'active' : ''}`} onClick={() => pickMeal(m)}>
                {m.name}<small>{m.calories} {t('aiCoach.builder.kcal')}</small>
              </button>
            ))}
            <button type="button" className={`aic-chip ${source === 'custom' ? 'active' : ''}`} onClick={() => setSource('custom')}>
              {t('aiCoach.builder.custom')}<small>P · C · F</small>
            </button>
          </div>
        ) : (
          <p className="aic-hint">{t('aiCoach.builder.noPlan')}</p>
        )}

        <span className="aic-section-label">{t('aiCoach.builder.targets')}</span>
        <div className="aic-macro-inputs">
          {MACROS.map((m) => (
            <label className="aic-field" key={m.key}>
              <span><i className={m.cls} />{t(`aiCoach.builder.${m.key}`)}</span>
              <div className="aic-input-wrap">
                <input
                  className="aic-input" type="number" inputMode="decimal" min="0" max="300" step="1"
                  value={macros[m.key]}
                  onChange={(e) => { setSource('custom'); setMacros((x) => ({ ...x, [m.key]: e.target.value })); }}
                />
                <span className="unit">{t('aiCoach.builder.grams')}</span>
              </div>
            </label>
          ))}
        </div>
        <div className="aic-kcal-line"><span>{t('aiCoach.builder.calories')}</span><strong>{total} {t('aiCoach.builder.kcal')}</strong></div>

        <span className="aic-section-label">{t('aiCoach.builder.mealType')}</span>
        <div className="aic-seg" role="radiogroup">
          {MEAL_TYPES.map((mt) => (
            <button type="button" key={mt} role="radio" aria-checked={mealType === mt} className={mealType === mt ? 'active' : ''} onClick={() => setMealType(mt)}>
              {t(`aiCoach.builder.types.${mt}`)}
            </button>
          ))}
        </div>

        <div className="aic-two">
          <label className="aic-field">
            <span>{t('aiCoach.builder.exclude')}</span>
            <input className="aic-input" value={exclude} maxLength={120} onChange={(e) => setExclude(e.target.value)} placeholder={t('aiCoach.builder.excludePlaceholder')} />
          </label>
          <label className="aic-field">
            <span>{t('aiCoach.builder.style')}</span>
            <input className="aic-input" value={style} maxLength={60} onChange={(e) => setStyle(e.target.value)} placeholder={t('aiCoach.builder.stylePlaceholder')} />
          </label>
        </div>

        {error && <div className="aic-error" role="alert">{error}</div>}
        <button type="submit" className="aic-btn aic-btn-primary aic-btn-block" disabled={loading}>
          <ChefHat size={18} />{t('aiCoach.builder.generate')}
        </button>
      </form>

      <div ref={resultRef} style={{ minWidth: 0 }}>
        {loading ? <LoadingSteps t={t} /> : recipe ? (
          <RecipeView
            recipe={recipe} t={t} isAr={isAr}
            onSave={save} saved={saved} saving={saving}
            onRegenerate={generate} regenerating={loading}
            onSwap={onSwap}
          />
        ) : (
          <div className="aic-empty">
            <div className="ico"><ChefHat size={26} /></div>
            <h4>{t('aiCoach.builder.emptyTitle')}</h4>
            <p>{t('aiCoach.builder.emptyText')}</p>
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------- Food swap ---------- */

const FoodSwap = ({ t, isAr, preset }) => {
  const [query, setQuery] = useState(preset?.name || '');
  const [amount, setAmount] = useState(preset?.grams || 150);
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [hl, setHl] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const name = (f) => (isAr ? f.name_ar || f.name : f.name);

  const find = useCallback(async (food = query, grams = amount) => {
    if (!String(food).trim()) return;
    setOpen(false);
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/api/ai/alternative-ingredients', { ingredient: String(food).trim(), amount: parseFloat(grams) || 100 });
      setResult(res.data.data);
    } catch (err) {
      setResult(null);
      setError(err.response?.data?.code === 'food_not_found' ? t('aiCoach.swap.notFound') : (err.response?.data?.message || t('aiCoach.swap.error')));
    } finally {
      setLoading(false);
    }
  }, [query, amount, t]);

  // Run immediately when opened from a recipe's "Swap" button
  useEffect(() => {
    if (preset?.name) { setQuery(preset.name); setAmount(preset.grams); find(preset.name, preset.grams); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setSuggestions([]); return undefined; }
    const id = setTimeout(async () => {
      try {
        const res = await api.get('/api/ai/foods', { params: { q } });
        setSuggestions(res.data.foods || []);
        setHl(-1);
      } catch { setSuggestions([]); }
    }, 200);
    return () => clearTimeout(id);
  }, [query]);

  const choose = (f) => { setQuery(f.name); setOpen(false); };
  const onKey = (e) => {
    if (!open || !suggestions.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setHl((h) => Math.min(h + 1, suggestions.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHl((h) => Math.max(h - 1, 0)); }
    else if (e.key === 'Enter' && hl >= 0) { e.preventDefault(); choose(suggestions[hl]); }
    else if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div className="aic-grid">
      <form className="aic-card" onSubmit={(e) => { e.preventDefault(); find(); }}>
        <h3>{t('aiCoach.swap.title')}</h3>
        <p className="aic-hint" style={{ marginBottom: '1rem' }}>{t('aiCoach.swap.text')}</p>
        <label className="aic-field">
          <span>{t('aiCoach.swap.food')}</span>
          <div className="aic-input-wrap">
            <input
              className="aic-input" value={query} maxLength={80} autoComplete="off"
              role="combobox" aria-expanded={open && suggestions.length > 0} aria-autocomplete="list"
              placeholder={t('aiCoach.swap.foodPlaceholder')}
              onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
              onFocus={() => setOpen(true)}
              onBlur={() => setTimeout(() => setOpen(false), 150)}
              onKeyDown={onKey}
            />
            {open && suggestions.length > 0 && (
              <ul className="aic-suggest" role="listbox">
                {suggestions.map((f, idx) => (
                  <li key={f.id}>
                    <button type="button" className={idx === hl ? 'hl' : ''} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(f)}>
                      <span>{name(f)}</span><small>{f.calories} {t('aiCoach.builder.kcal')}/100g</small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </label>
        <label className="aic-field" style={{ marginTop: '0.75rem' }}>
          <span>{t('aiCoach.swap.amount')}</span>
          <div className="aic-input-wrap">
            <input className="aic-input" type="number" min="1" max="2000" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <span className="unit">{t('aiCoach.builder.grams')}</span>
          </div>
        </label>
        {error && <div className="aic-error" role="alert">{error}</div>}
        <button type="submit" className="aic-btn aic-btn-primary aic-btn-block" disabled={loading || !query.trim()}>
          <Search size={17} />{t('aiCoach.swap.find')}
        </button>
      </form>

      <div style={{ minWidth: 0 }}>
        {loading ? (
          <div className="aic-card aic-loading"><div className="aic-skel" style={{ width: '50%' }} /><div className="aic-skel" /><div className="aic-skel" style={{ width: '80%' }} /></div>
        ) : result ? (
          <div className="aic-card">
            <span className="aic-section-label">{t('aiCoach.swap.original')}</span>
            <div className="aic-swap-orig">
              <strong>{result.original.grams} {t('aiCoach.builder.grams')} · {name(result.original)}</strong>
              <div className="aic-macro-mini">
                <span><b>{result.original.calories}</b> {t('aiCoach.builder.kcal')}</span>
                <span>P <b>{Math.round(result.original.protein)}</b></span>
                <span>C <b>{Math.round(result.original.carbs)}</b></span>
                <span>F <b>{Math.round(result.original.fats)}</b></span>
              </div>
            </div>
            <span className="aic-section-label">{t('aiCoach.swap.alternatives')}</span>
            {result.alternatives.length ? (
              <div className="aic-swap-list">
                {result.alternatives.map((a) => (
                  <div className="aic-swap-item" key={a.food_id}>
                    <div className="top">
                      <span className="grams">{a.grams}<small style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}> {t('aiCoach.builder.grams')}</small></span>
                      <span className="aic-badge good">{t('aiCoach.swap.match', { value: a.match })}</span>
                    </div>
                    <div className="name">{name(a)}</div>
                    <div className="aic-match"><span style={{ width: `${a.match}%` }} /></div>
                    <div className="aic-macro-mini">
                      <span><b>{a.calories}</b> {t('aiCoach.builder.kcal')}</span>
                      <span>P <b>{Math.round(a.protein)}</b></span>
                      <span>C <b>{Math.round(a.carbs)}</b></span>
                      <span>F <b>{Math.round(a.fats)}</b></span>
                    </div>
                  </div>
                ))}
              </div>
            ) : <p className="aic-hint">{t('aiCoach.swap.empty')}</p>}
          </div>
        ) : (
          <div className="aic-empty">
            <div className="ico"><ArrowLeftRight size={26} /></div>
            <h4>{t('aiCoach.swap.title')}</h4>
            <p>{t('aiCoach.swap.text')}</p>
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------- Saved recipes ---------- */

const SavedRecipes = ({ recipes, t, isAr, onDelete }) => {
  const [open, setOpen] = useState(null);
  if (!recipes.length) {
    return (
      <div className="aic-empty">
        <div className="ico"><BookMarked size={26} /></div>
        <p>{t('aiCoach.saved.empty')}</p>
      </div>
    );
  }
  const date = (d) => new Date(d).toLocaleDateString(isAr ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <div className="aic-saved-grid">
      {recipes.map((r) => (
        open === r.id ? (
          <div key={r.id} style={{ gridColumn: '1 / -1', minWidth: 0 }}>
            <RecipeView recipe={{ ...r, totals: { protein: r.protein, carbs: r.carbs, fats: r.fats, calories: r.calories }, accuracy: 100 }} t={t} isAr={isAr} />
            <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" style={{ marginTop: '0.5rem' }} onClick={() => setOpen(null)}>
              <ChevronUp size={14} />{t('aiCoach.saved.hide')}
            </button>
          </div>
        ) : (
          <div className="aic-card aic-saved" key={r.id}>
            <div className="aic-badges">
              {r.source === 'ai'
                ? <span className="aic-badge ai"><Sparkles size={12} />{t('aiCoach.result.byAi')}</span>
                : <span className="aic-badge engine"><Cpu size={12} />{t('aiCoach.result.byEngine')}</span>}
              {r.meal_type && <span className="aic-badge">{t(`aiCoach.builder.types.${r.meal_type}`)}</span>}
            </div>
            <h4>{r.meal_name}</h4>
            <div className="aic-macro-mini">
              <span><b>{r.calories}</b> {t('aiCoach.builder.kcal')}</span>
              <span>P <b>{Math.round(r.protein)}</b></span>
              <span>C <b>{Math.round(r.carbs)}</b></span>
              <span>F <b>{Math.round(r.fats)}</b></span>
            </div>
            <div className="meta">{date(r.created_at)} · {r.ingredients.length} {t('aiCoach.result.ingredients').toLowerCase()}</div>
            <div className="acts">
              <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" onClick={() => setOpen(r.id)}>
                <ChevronDown size={14} />{t('aiCoach.saved.show')}
              </button>
              <button type="button" className="aic-btn aic-btn-danger aic-btn-sm" onClick={() => onDelete(r.id)} aria-label={t('aiCoach.saved.delete')}>
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        )
      ))}
    </div>
  );
};

/* ---------- Main ---------- */

const AiNutritionCoach = () => {
  const { t, i18n } = useTranslation();
  const isAr = i18n.language === 'ar';
  const [status, setStatus] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState('builder');
  const [recipes, setRecipes] = useState([]);
  const [swapPreset, setSwapPreset] = useState(null);

  const loadStatus = useCallback(async () => {
    try {
      const res = await api.get('/api/ai/status');
      setStatus(res.data);
      setLoadError('');
    } catch (err) {
      setLoadError(err.response?.data?.message || t('aiCoach.builder.error'));
    }
  }, [t]);

  const loadRecipes = useCallback(async () => {
    try {
      const res = await api.get('/api/ai/my-recipes');
      setRecipes(res.data.recipes || []);
    } catch { /* list stays as is */ }
  }, []);

  useEffect(() => { loadStatus(); loadRecipes(); }, [loadStatus, loadRecipes]);

  const deleteRecipe = async (id) => {
    if (!window.confirm(t('aiCoach.saved.confirmDelete'))) return;
    try {
      await api.delete(`/api/ai/my-recipes/${id}`);
      setRecipes((r) => r.filter((x) => x.id !== id));
    } catch { /* ignore */ }
  };

  const credits = status?.credits;
  const creditPct = credits?.max ? Math.round((credits.remaining / credits.max) * 100) : 0;
  const tabs = useMemo(() => [
    { id: 'builder', icon: ChefHat, label: t('aiCoach.tabs.builder') },
    { id: 'swap', icon: ArrowLeftRight, label: t('aiCoach.tabs.swap') },
    { id: 'saved', icon: BookMarked, label: t('aiCoach.tabs.saved'), count: recipes.length },
    { id: 'shopping', icon: ShoppingCart, label: t('aiCoach.tabs.shopping', 'Shopping list') },
    { id: 'eatout', icon: Utensils, label: t('aiCoach.tabs.eatout', 'Eating out') },
    { id: 'photo', icon: Camera, label: t('aiCoach.tabs.photo', 'Meal photo') }
  ], [t, recipes.length]);

  return (
    <div className="aic animate-fade-in-up">
      <div className="aic-hero">
        <div className="aic-hero-main">
          <div className="aic-hero-icon"><Sparkles size={24} /></div>
          <div style={{ minWidth: 0 }}>
            <h2>{t('aiCoach.title')}</h2>
            <p>{t('aiCoach.subtitle')}</p>
          </div>
        </div>
        <div className="aic-hero-side">
          <StatusPill status={status} t={t} />
          {status?.enabled && credits && (
            status.ai?.available ? (
              <div className="aic-credits">
                <div className="aic-credits-label">{t('aiCoach.credits', { remaining: credits.remaining, max: credits.max })}</div>
                <div className="aic-meter"><span style={{ width: `${creditPct}%` }} /></div>
                <p className="aic-hint" style={{ marginTop: '0.35rem' }}>{t('aiCoach.creditsHint')}</p>
              </div>
            ) : <p className="aic-hint" style={{ textAlign: 'end' }}>{t('aiCoach.statusEngineHint')}</p>
          )}
        </div>
      </div>

      {loadError && <div className="aic-error">{loadError}</div>}

      {status && !status.enabled ? (
        <div className="aic-card aic-locked">
          <div className="ico"><Lock size={26} /></div>
          <h3>{t('aiCoach.disabledTitle')}</h3>
          <p>{t('aiCoach.disabledText')}</p>
        </div>
      ) : status ? (
        <>
          <div className="aic-tabs" role="tablist">
            {tabs.map(({ id, icon: Icon, label, count }) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} className={`aic-tab ${tab === id ? 'active' : ''}`} onClick={() => setTab(id)}>
                <Icon size={16} />{label}{count ? <span className="count">{count}</span> : null}
              </button>
            ))}
          </div>
          {/* Builder stays mounted so a generated meal survives switching tabs */}
          <div hidden={tab !== 'builder'}>
            <MealBuilder
              status={status} t={t} isAr={isAr}
              onCredits={(c) => setStatus((s) => ({ ...s, credits: c }))}
              onSaved={loadRecipes}
              onSwap={(i) => { setSwapPreset({ name: i.name, grams: i.grams, at: Date.now() }); setTab('swap'); }}
            />
          </div>
          {tab === 'swap' && <FoodSwap t={t} isAr={isAr} preset={swapPreset} />}
          {tab === 'saved' && <SavedRecipes recipes={recipes} t={t} isAr={isAr} onDelete={deleteRecipe} />}
          {tab === 'shopping' && <ShoppingList />}
          {tab === 'eatout' && <EatingOut />}
          {tab === 'photo' && <MealPhoto aiAvailable={status.ai?.available} />}
        </>
      ) : !loadError ? (
        <div className="aic-card aic-loading"><div className="aic-skel" style={{ width: '40%' }} /><div className="aic-skel" /><div className="aic-skel" style={{ width: '75%' }} /></div>
      ) : null}
    </div>
  );
};

export default AiNutritionCoach;
