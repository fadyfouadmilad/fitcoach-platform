/** Extra AI nutrition tools for clients: shopping list, eating out, meal photo. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ShoppingCart, Printer, Copy, Check, Utensils, Camera, Sparkles, Cpu, AlertTriangle, Lightbulb, Info } from 'lucide-react';
import api from '../../services/api';
import { useL, Skeleton, Empty, Chip, errorText } from './shared';

const CAT = {
  protein: ['Protein', 'البروتين', '🥩'], dairy: ['Dairy', 'الألبان', '🥛'], carb: ['Carbs & grains', 'النشويات', '🍚'],
  veg: ['Vegetables', 'الخضار', '🥦'], fruit: ['Fruit', 'الفاكهة', '🍌'], fat: ['Fats & nuts', 'الدهون والمكسرات', '🥜'], other: ['Other', 'أخرى', '🛒']
};
const UNIT = { g: ['g', 'جم'], kg: ['kg', 'كجم'], l: ['L', 'لتر'], eggs: ['eggs', 'بيضة'], egg_whites: ['egg whites', 'بياض بيضة'] };

export const ShoppingList = () => {
  const L = useL();
  const [days, setDays] = useState(7);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [checked, setChecked] = useState(() => {
    try { return JSON.parse(localStorage.getItem('shopping_checked') || '{}'); } catch { return {}; }
  });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setData(null);
    api.get('/api/ai/shopping-list', { params: { days } })
      .then((r) => setData(r.data))
      .catch((e) => setError(errorText(e, L('Could not build the list.', 'تعذر إنشاء القائمة.'))));
  }, [days]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { localStorage.setItem('shopping_checked', JSON.stringify(checked)); }, [checked]);

  const lineText = (i) => `${L(i.name_en, i.name_ar)} — ${L.num(i.amount)} ${L(...UNIT[i.unit])}`;
  const copy = async () => {
    const text = data.groups.map((g) => `${CAT[g.category][2]} ${L(CAT[g.category][0], CAT[g.category][1])}\n${g.items.map((i) => `• ${lineText(i)}`).join('\n')}`).join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard blocked */ }
  };

  if (error) return <div className="aic-error">{error}</div>;
  if (!data) return <Skeleton lines={6} />;
  if (!data.plan) return <div className="co-card"><Empty icon={ShoppingCart} title={L('No diet plan yet', 'لا توجد خطة غذائية بعد')} text={L('Your shopping list is built from the diet plan your coach assigns.', 'قائمة التسوق تُبنى من الخطة الغذائية التي يحددها المدرب.')} /></div>;
  const total = data.groups.reduce((n, g) => n + g.items.length, 0);
  const done = data.groups.reduce((n, g) => n + g.items.filter((i) => checked[i.name_en]).length, 0);

  return (
    <div className="co">
      <div className="co-card">
        <div className="co-card-head">
          <div>
            <h3><ShoppingCart size={18} /> {L('Shopping list', 'قائمة التسوق')}</h3>
            <p>{L('Calculated from your diet plan', 'محسوبة من خطتك الغذائية')}: {data.plan.title}</p>
          </div>
          <div className="co-actions">
            <div className="aic-seg" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', minWidth: 210 }}>
              {[3, 7, 14].map((d) => <button key={d} type="button" className={days === d ? 'active' : ''} onClick={() => setDays(d)}>{d} {L('days', 'أيام')}</button>)}
            </div>
            <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" onClick={copy}>{copied ? <Check size={14} /> : <Copy size={14} />} {copied ? L('Copied', 'تم النسخ') : L('Copy', 'نسخ')}</button>
            <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" onClick={() => window.print()}><Printer size={14} /> {L('Print', 'طباعة')}</button>
          </div>
        </div>
        <div className="td-progress" style={{ marginBottom: '1rem' }}><span style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
        <div className="co-grid-2">
          {data.groups.map((g) => (
            <div key={g.category}>
              <div className="co-section-title">{CAT[g.category][2]} {L(CAT[g.category][0], CAT[g.category][1])}</div>
              <div className="co-habits">
                {g.items.map((i) => (
                  <button key={i.name_en} type="button" className={`co-habit ${checked[i.name_en] ? 'done' : ''}`} onClick={() => setChecked((c) => ({ ...c, [i.name_en]: !c[i.name_en] }))} aria-pressed={!!checked[i.name_en]}>
                    <span className="box">{checked[i.name_en] && <Check size={14} strokeWidth={3} />}</span>
                    <span className="txt" style={checked[i.name_en] ? { textDecoration: 'line-through', opacity: 0.7 } : undefined}>
                      {L(i.name_en, i.name_ar)}
                      <small>{i.meals.join(' · ')}</small>
                    </span>
                    <strong style={{ whiteSpace: 'nowrap' }}>{L.num(i.amount)} {L(...UNIT[i.unit])}</strong>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        {data.unmatched.length > 0 && (
          <div className="aic-notice" style={{ marginTop: '1rem' }}>
            <Info size={16} />
            <span>{L('Also in your plan (amounts not calculated):', 'موجود أيضًا في خطتك (بدون حساب الكمية):')} {data.unmatched.map((u) => u.text).join('، ')}</span>
          </div>
        )}
      </div>
    </div>
  );
};

const SourceBadge = ({ source, L }) => (
  source === 'ai'
    ? <span className="aic-badge ai"><Sparkles size={12} /> {L('AI', 'ذكاء اصطناعي')}</span>
    : <span className="aic-badge engine"><Cpu size={12} /> {L('Smart engine', 'المحرك الذكي')}</span>
);

const usePlanMeals = () => {
  const [meals, setMeals] = useState([]);
  useEffect(() => { api.get('/api/ai/status').then((r) => setMeals(r.data.meals || [])).catch(() => {}); }, []);
  return meals;
};

export const EatingOut = () => {
  const L = useL();
  const meals = usePlanMeals();
  const [mealId, setMealId] = useState('');
  const [restaurant, setRestaurant] = useState('');
  const [menu, setMenu] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [out, setOut] = useState(null);
  const meal = meals.find((m) => String(m.id) === String(mealId));

  const run = async (e) => {
    e.preventDefault();
    if (menu.trim().length < 3) return setError(L('Paste the menu or type the dishes.', 'الصق المنيو أو اكتب الأطباق.'));
    setBusy(true);
    setError('');
    try {
      const body = { menu, restaurant, language: L.ar ? 'ar' : 'en', ...(meal ? { mealId: meal.id } : {}) };
      const r = await api.post('/api/ai/eating-out', body);
      setOut(r.data);
    } catch (err) {
      setError(errorText(err, L('Could not analyse the menu.', 'تعذر تحليل المنيو.')));
    } finally {
      setBusy(false);
    }
  };
  const fitTone = { great: 'green', good: 'blue', ok: 'amber' };
  const fitText = { great: L('Great fit', 'مناسب جدًا'), good: L('Good fit', 'مناسب'), ok: L('OK with changes', 'مقبول مع تعديلات') };

  return (
    <div className="co-split">
      <form className="co-card" onSubmit={run}>
        <div className="co-card-head"><div><h3><Utensils size={18} /> {L('Eating out', 'الأكل بره')}</h3><p>{L('Paste the menu and get the best choices for your plan.', 'الصق المنيو واعرف أفضل اختيار لخطتك.')}</p></div></div>
        <label><span className="co-label">{L('Which meal is this?', 'أي وجبة دي؟')}</span>
          <select className="aic-input" value={mealId} onChange={(e) => setMealId(e.target.value)}>
            <option value="">{L('Not sure — just pick healthy options', 'مش متأكد — اختار الصحي')}</option>
            {meals.map((m) => <option key={m.id} value={m.id}>{m.name} · {m.calories} kcal</option>)}
          </select>
        </label>
        {meal && <p className="co-small" style={{ margin: '0.4rem 0 0' }}>{L('Target', 'الهدف')}: P {Math.round(meal.protein)} · C {Math.round(meal.carbs)} · F {Math.round(meal.fats)}</p>}
        <label style={{ display: 'block', marginTop: '0.75rem' }}><span className="co-label">{L('Restaurant (optional)', 'المطعم (اختياري)')}</span>
          <input className="aic-input" value={restaurant} maxLength={100} onChange={(e) => setRestaurant(e.target.value)} placeholder={L('e.g. a burger place, Lebanese grill', 'مثلاً: مطعم برجر، مشويات')} />
        </label>
        <label style={{ display: 'block', marginTop: '0.75rem' }}><span className="co-label">{L('Menu — one dish per line', 'المنيو — طبق في كل سطر')}</span>
          <textarea className="aic-input" rows={7} maxLength={4000} value={menu} onChange={(e) => setMenu(e.target.value)} placeholder={L('Grilled chicken with rice\nBeef burger with fries\nCaesar salad', 'فراخ مشوية مع رز\nبرجر لحم مع بطاطس\nسلطة سيزر')} />
        </label>
        {error && <div className="aic-error">{error}</div>}
        <button type="submit" className="aic-btn aic-btn-primary aic-btn-block" disabled={busy}>{busy ? L('Analysing…', 'جارِ التحليل…') : L('Find my best options', 'اعرف أفضل اختيار')}</button>
      </form>
      <div className="co-card">
        {!out ? (
          <Empty icon={Utensils} title={L('Your picks will appear here', 'اختياراتك هتظهر هنا')} text={L('We rank each dish against your meal targets and tell you what to ask the waiter.', 'بنرتب كل طبق حسب أهداف وجبتك ونقولك تطلب إيه من الجرسون.')} />
        ) : (
          <div className="co">
            <div className="co-card-head" style={{ margin: 0 }}><h3>{L('Best choices', 'أفضل الاختيارات')}</h3><SourceBadge source={out.result.source} L={L} /></div>
            {out.notice && out.result.source !== 'ai' && <div className="aic-notice"><Info size={16} /><span>{L('AI is offline — estimates come from our food database.', 'الذكاء الاصطناعي غير متاح — التقديرات من قاعدة بيانات الأطعمة.')}</span></div>}
            {!out.result.best.length && <p className="co-muted">{L('We could not recognise these dishes. Try simpler names (e.g. "grilled chicken with rice").', 'لم نتعرف على الأطباق. جرّب أسماء أبسط (مثل "فراخ مشوية مع رز").')}</p>}
            {out.result.best.map((b, i) => (
              <div key={i} className="co-quote" style={{ whiteSpace: 'normal' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <strong>{i + 1}. {b.item}</strong>
                  {b.fit && <Chip tone={fitTone[b.fit]}>{fitText[b.fit]}</Chip>}
                </div>
                <div className="aic-macro-mini" style={{ margin: '0.4rem 0' }}>
                  <span><b>{b.calories}</b> kcal</span><span>P <b>{b.protein}</b></span><span>C <b>{b.carbs}</b></span><span>F <b>{b.fats}</b></span>
                </div>
                {b.why && <div className="co-small">{b.why}</div>}
                {b.modifications?.length > 0 && <ul style={{ margin: '0.4rem 0 0', paddingInlineStart: '1.1rem', fontSize: '0.84rem' }}>{b.modifications.map((m, j) => <li key={j}>{m}</li>)}</ul>}
              </div>
            ))}
            {out.result.avoid?.length > 0 && (
              <div><div className="co-section-title"><AlertTriangle size={12} /> {L('Better to avoid', 'الأفضل تتجنب')}</div><div className="aic-badges">{out.result.avoid.map((a, i) => <Chip key={i} tone="red">{a}</Chip>)}</div></div>
            )}
            {out.result.tips?.length > 0 && (
              <div><div className="co-section-title"><Lightbulb size={12} /> {L('Tips', 'نصائح')}</div><ul style={{ margin: 0, paddingInlineStart: '1.1rem', fontSize: '0.85rem', lineHeight: 1.7, color: 'var(--text-secondary)' }}>{out.result.tips.map((t, i) => <li key={i}>{t}</li>)}</ul></div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const MealPhoto = ({ aiAvailable }) => {
  const L = useL();
  const meals = usePlanMeals();
  const [mealId, setMealId] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [out, setOut] = useState(null);
  const inputRef = useRef(null);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const choose = (f) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) return setError(L('Choose a photo.', 'اختر صورة.'));
    if (f.size > 10 * 1024 * 1024) return setError(L('Photo is too large (max 10 MB).', 'الصورة كبيرة جدًا (الحد 10 ميجا).'));
    setError('');
    setOut(null);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };
  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    const fd = new FormData();
    fd.append('photo', file);
    fd.append('language', L.ar ? 'ar' : 'en');
    if (mealId) fd.append('mealId', mealId);
    try {
      const r = await api.post('/api/ai/meal-photo', fd, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 70000 });
      setOut(r.data);
    } catch (err) {
      const code = err.response?.data?.code;
      setError(code === 'ai_unavailable'
        ? L('Photo analysis needs the AI service, which is offline right now. Please try again later.', 'تحليل الصور يحتاج خدمة الذكاء الاصطناعي، وهي غير متاحة الآن.')
        : errorText(err, L('Could not analyse the photo.', 'تعذر تحليل الصورة.')));
    } finally {
      setBusy(false);
    }
  };
  const target = useMemo(() => meals.find((m) => String(m.id) === String(mealId)), [meals, mealId]);

  return (
    <div className="co-split">
      <div className="co-card">
        <div className="co-card-head"><div><h3><Camera size={18} /> {L('Snap your meal', 'صوّر وجبتك')}</h3><p>{L('Get an estimate of calories and macros from a photo.', 'اعرف السعرات والماكروز من صورة.')}</p></div></div>
        {aiAvailable === false && <div className="aic-notice" style={{ marginBottom: '0.75rem' }}><Info size={16} /><span>{L('This tool needs the AI service, which is offline right now.', 'هذه الأداة تحتاج خدمة الذكاء الاصطناعي، وهي غير متاحة الآن.')}</span></div>}
        <label className="co-photo-slot" style={{ aspectRatio: '4 / 3' }}>
          <input ref={inputRef} type="file" accept="image/*" capture="environment" onChange={(e) => choose(e.target.files?.[0])} />
          {preview ? <img src={preview} alt="" /> : <><Camera size={26} />{L('Take or choose a photo', 'التقط أو اختر صورة')}</>}
        </label>
        <label style={{ display: 'block', marginTop: '0.75rem' }}><span className="co-label">{L('Compare with a planned meal (optional)', 'قارن بوجبة من خطتك (اختياري)')}</span>
          <select className="aic-input" value={mealId} onChange={(e) => setMealId(e.target.value)}>
            <option value="">—</option>
            {meals.map((m) => <option key={m.id} value={m.id}>{m.name} · {m.calories} kcal</option>)}
          </select>
        </label>
        {error && <div className="aic-error">{error}</div>}
        <button type="button" className="aic-btn aic-btn-primary aic-btn-block" disabled={!file || busy || aiAvailable === false} onClick={run}>{busy ? L('Analysing photo…', 'جارِ تحليل الصورة…') : L('Analyse meal', 'حلّل الوجبة')}</button>
        <p className="co-small" style={{ marginTop: '0.6rem' }}>{L('Estimates from photos can be off by 20–30%, especially hidden oil and sauces.', 'التقدير من الصور قد يختلف 20–30%، خاصة الزيت والصوصات.')}</p>
      </div>
      <div className="co-card">
        {!out ? <Empty icon={Camera} title={L('Results appear here', 'النتيجة هتظهر هنا')} text={L('Each food is listed with an estimated weight and macros.', 'كل صنف هيظهر بوزن وماكروز تقديرية.')} /> : !out.result.is_food ? (
          <Empty icon={AlertTriangle} title={L('No food found in this photo', 'لا يوجد طعام في الصورة')} text={out.result.notes?.join(' ')} />
        ) : (
          <div className="co">
            <div className="co-card-head" style={{ margin: 0 }}><h3>{out.result.meal_name}</h3><div className="co-actions"><SourceBadge source="ai" L={L} /><Chip tone={out.result.confidence === 'high' ? 'green' : out.result.confidence === 'medium' ? 'blue' : 'amber'}>{L('Confidence', 'الثقة')}: {L(out.result.confidence, { low: 'منخفضة', medium: 'متوسطة', high: 'عالية' }[out.result.confidence])}</Chip></div></div>
            <div className="co-table-wrap">
              <table className="co-table">
                <thead><tr><th>{L('Food', 'الصنف')}</th><th className="num">{L('g', 'جم')}</th><th className="num">kcal</th><th className="num">P</th><th className="num">C</th><th className="num">F</th></tr></thead>
                <tbody>
                  {out.result.items.map((i, k) => <tr key={k}><td>{i.name}</td><td className="num">{i.grams}</td><td className="num">{i.calories}</td><td className="num">{i.protein}</td><td className="num">{i.carbs}</td><td className="num">{i.fats}</td></tr>)}
                  <tr style={{ fontWeight: 800 }}><td>{L('Total', 'الإجمالي')}</td><td /><td className="num">{out.result.total.calories}</td><td className="num">{out.result.total.protein}</td><td className="num">{out.result.total.carbs}</td><td className="num">{out.result.total.fats}</td></tr>
                  {target && <tr className="co-muted"><td>{L('Plan target', 'هدف الخطة')}</td><td /><td className="num">{target.calories}</td><td className="num">{Math.round(target.protein)}</td><td className="num">{Math.round(target.carbs)}</td><td className="num">{Math.round(target.fats)}</td></tr>}
                </tbody>
              </table>
            </div>
            {out.result.notes?.length > 0 && <ul style={{ margin: 0, paddingInlineStart: '1.1rem', fontSize: '0.85rem', lineHeight: 1.7, color: 'var(--text-secondary)' }}>{out.result.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>}
          </div>
        )}
      </div>
    </div>
  );
};
