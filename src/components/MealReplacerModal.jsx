import React, { useState, useEffect, useRef } from 'react';
import { 
  X, RefreshCw, Star, Clock, Sparkles, AlertTriangle, 
  ArrowRight, ShieldCheck, HelpCircle, Layers, CheckCircle2, 
  ChevronRight, Printer, Copy, Play, PlusCircle, CheckSquare, MinusCircle
} from 'lucide-react';
import api, { dietService } from '../services/api';
import { useTranslation } from 'react-i18next';

// Dynamic character typing effect for AI-generated instructions
const TypewriterText = ({ text = '', delay = 15 }) => {
  const [displayedText, setDisplayedText] = useState('');
  
  useEffect(() => {
    setDisplayedText('');
    if (!text) return;
    
    let index = 0;
    const interval = setInterval(() => {
      setDisplayedText((prev) => prev + text.charAt(index));
      index++;
      if (index >= text.length) {
        clearInterval(interval);
      }
    }, delay);
    
    return () => clearInterval(interval);
  }, [text, delay]);
  
  return <div style={{ whiteSpace: 'pre-wrap' }}>{displayedText}</div>;
};

// Visual Kitchen Timer component for Cooking Mode
const KitchenTimer = () => {
  const [time, setTime] = useState(0); // seconds
  const [isActive, setIsActive] = useState(false);
  const [inputMinutes, setInputMinutes] = useState(5);
  
  useEffect(() => {
    let interval = null;
    if (isActive && time > 0) {
      interval = setInterval(() => {
        setTime(prev => prev - 1);
      }, 1000);
    } else if (time === 0) {
      setIsActive(false);
    }
    return () => clearInterval(interval);
  }, [isActive, time]);

  const startTimer = () => {
    if (time === 0) {
      setTime(inputMinutes * 60);
    }
    setIsActive(true);
  };

  const pauseTimer = () => setIsActive(false);
  const resetTimer = () => {
    setIsActive(false);
    setTime(0);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-light)', borderRadius: '12px', padding: '16px', marginTop: '16px', textAlign: 'center' }}>
      <h4 style={{ margin: '0 0 10px 0', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>⏱️ Kitchen Timer</h4>
      {time > 0 ? (
        <div>
          <div style={{ fontSize: '2.5rem', fontWeight: 'bold', fontFamily: 'monospace', color: 'var(--accent-blue-light)', margin: '10px 0' }}>
            {formatTime(time)}
          </div>
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
            {isActive ? (
              <button className="btn btn-secondary" onClick={pauseTimer} style={{ fontSize: '0.8rem', padding: '6px 12px' }}>Pause</button>
            ) : (
              <button className="btn btn-primary" onClick={startTimer} style={{ fontSize: '0.8rem', padding: '6px 12px' }}>Resume</button>
            )}
            <button className="btn btn-secondary" onClick={resetTimer} style={{ fontSize: '0.8rem', padding: '6px 12px', color: 'var(--danger)' }}>Reset</button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', justifyContent: 'center' }}>
          <input 
            type="number" 
            value={inputMinutes} 
            onChange={(e) => setInputMinutes(Math.max(1, parseInt(e.target.value) || 1))}
            style={{ width: '60px', background: 'var(--bg-surface-raised)', border: '1px solid var(--border-light)', color: 'var(--text-primary)', padding: '6px', borderRadius: '6px', textAlign: 'center' }}
          />
          <span style={{ fontSize: '0.85rem' }}>Mins</span>
          <button className="btn btn-primary" onClick={startTimer} style={{ fontSize: '0.8rem', padding: '6px 12px' }}>Start</button>
        </div>
      )}
    </div>
  );
};

const AiPremiumLoader = ({ text, lang }) => {
  const [step, setStep] = useState(0);
  const stepsEn = [
    "Generating AI Recipe...",
    "Analyzing Nutrition Matrix...",
    "Matching Ingredients...",
    "Creating Healthy Recipe..."
  ];
  const stepsAr = [
    "جاري إنشاء وصفة الذكاء الاصطناعي...",
    "جاري تحليل العناصر الغذائية...",
    "جاري مطابقة المكونات...",
    "جاري ابتكار وصفة صحية متوازنة..."
  ];
  const steps = lang === 'ar' ? stepsAr : stepsEn;

  useEffect(() => {
    const interval = setInterval(() => {
      setStep((prev) => (prev + 1) % steps.length);
    }, 1500);
    return () => clearInterval(interval);
  }, [steps.length]);

  return (
    <div className="ai-premium-loader">
      <div className="loader-ring-wrapper">
        <div className="loader-ring-spin" />
        <div className="loader-ring-inner" />
        <Sparkles className="loader-icon-cpu spinner" size={32} style={{ color: 'var(--accent-blue-light)' }} />
      </div>
      <div className="loader-bar-progress">
        <div className="loader-bar-fill" />
      </div>
      <h4 className="loader-heading">{steps[step]}</h4>
      {text && <p className="loader-subtext">{text}</p>}
    </div>
  );
};

export default function MealReplacerModal({ meal, onClose }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const [activeTab, setActiveTab] = useState('replacements'); // 'replacements', 'single', 'favorites', 'history'
  
  // Loading & Flow State
  const [scanning, setScanning] = useState(true);
  const [solvingText, setSolvingText] = useState('');
  const [generating, setGenerating] = useState(false);
  
  // Main Data States
  const [recipe, setRecipe] = useState(null);
  const [originalTargets, setOriginalTargets] = useState(null);
  const [allowedFoods, setAllowedFoods] = useState([]);
  const [checkedFoods, setCheckedFoods] = useState({});
  const [savedFavorites, setSavedFavorites] = useState([]);
  const [history, setHistory] = useState([]);
  
  // Single substitute state
  const [selectedIngredient, setSelectedIngredient] = useState('');
  const [singleSubstitutes, setSingleSubstitutes] = useState([]);
  const [singleLoading, setSingleLoading] = useState(false);
  
  // Additional Client UI overlays
  const [showCookingMode, setShowCookingMode] = useState(false);
  const [checkedInstructions, setCheckedInstructions] = useState({});
  const [showNutritionFacts, setShowNutritionFacts] = useState(false);
  
  // Interaction feedbacks
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [error, setError] = useState('');

  // Initial load
  useEffect(() => {
    if (meal) {
      generateMealReplacements();
      loadFavorites();
      loadHistory();
    }
  }, [meal]);

  // Premium loading transitions
  useEffect(() => {
    if (scanning) {
      const texts = [
        lang === 'ar' ? 'تحليل العناصر الغذائية...' : 'Analyzing Nutrition Matrix...',
        lang === 'ar' ? 'البحث عن بدائل مناسبة في قاعدة البيانات...' : 'Searching local substitutions database...',
        lang === 'ar' ? 'إرسال الأهداف الغذائية والبدائل للذكاء الاصطناعي...' : 'Sending targets & allowed coordinates to Gemini...',
      ];
      
      let i = 0;
      setSolvingText(texts[0]);
      
      const interval = setInterval(() => {
        i = (i + 1) % texts.length;
        setSolvingText(texts[i]);
      }, 500);

      const timeout = setTimeout(() => {
        setScanning(false);
        clearInterval(interval);
      }, 1500);

      return () => {
        clearInterval(interval);
        clearTimeout(timeout);
      };
    }
  }, [scanning, lang]);

  const generateMealReplacements = async (force = false) => {
    try {
      setError('');
      setGenerating(true);
      console.log('[DEBUG] Button clicked: Create AI Recipe in Modal');
      console.log('[DEBUG] API request started: /api/v1/diets/replace');
      
      // Get currently selected foods
      const selectedList = Object.keys(checkedFoods).filter(k => checkedFoods[k]);

      // Create a 20 second timeout promise
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('TIMEOUT_ERROR')), 20000)
      );

      const res = await Promise.race([
        dietService.replaceMeal({
          mealId: meal.id,
          mealName: meal.name,
          ingredientsText: meal.ingredients,
          caloriesTarget: meal.calories,
          allowedFoods: selectedList.length > 0 ? selectedList : undefined,
          forceFresh: force
        }),
        timeoutPromise
      ]);

      console.log('[DEBUG] Response returned from backend in Modal');
      if (res.data && res.data.success && res.data.data) {
        const payload = res.data.data;
        setRecipe(payload.recipe || null);
        setOriginalTargets(payload.originalTargets || null);
        
        // Setup checkboxes on first load
        if (payload.allowedFoods && allowedFoods.length === 0) {
          setAllowedFoods(payload.allowedFoods);
          const initialChecked = {};
          payload.allowedFoods.forEach(food => {
            initialChecked[food] = true;
          });
          setCheckedFoods(initialChecked);
        }

        // Auto-select first parsed ingredient for single substitute tab
        if (payload.originalTargets && payload.originalTargets.ingredients.length > 0) {
          const firstIng = payload.originalTargets.ingredients[0];
          setSelectedIngredient(firstIng.food_name);
          handleLoadSingleSubstitutes(firstIng.food_name, firstIng.weight_grams);
        }
        console.log('[DEBUG] Frontend rendered recipe replacement successfully');
      }
    } catch (err) {
      console.error('[DEBUG] Modal replacement generation failed or timed out:', err);
      setScanning(false); // Clear mount overlay immediately on failure!
      if (err.message === 'TIMEOUT_ERROR') {
        setError(lang === 'ar' ? 'انتهت مهلة الطلب (20 ثانية). يرجى المحاولة مرة أخرى.' : 'We couldn\'t generate a recipe right now (20s timeout). Please try again.');
      } else {
        setError(err.response?.data?.message || 'We couldn\'t generate a recipe right now. Please try again.');
      }
    } finally {
      setGenerating(false);
      setScanning(false); // Clear the scanning screen overlay when loaded or failed
    }
  };

  const handleCheckboxChange = (foodName) => {
    setCheckedFoods(prev => ({
      ...prev,
      [foodName]: !prev[foodName]
    }));
  };

  const handleLoadSingleSubstitutes = async (foodName, weight) => {
    setSingleLoading(true);
    try {
      const res = await dietService.replaceSingle({
        foodName,
        weightGrams: weight
      });
      if (res.data && res.data.success && res.data.data) {
        setSingleSubstitutes(res.data.data.substitutes || []);
      }
    } catch (err) {
      console.warn('Failed to load single substitutes:', err);
    } finally {
      setSingleLoading(false);
    }
  };

  const loadFavorites = async () => {
    try {
      const res = await dietService.getFavorites();
      if (res.data && res.data.success && res.data.data) {
        setSavedFavorites(res.data.data.favorites || []);
      }
    } catch (err) {
      console.warn('Failed to load favorites:', err);
    }
  };

  const loadHistory = async () => {
    try {
      const res = await dietService.getHistory();
      if (res.data && res.data.success && res.data.data) {
        setHistory(res.data.data.history || []);
      }
    } catch (err) {
      console.warn('Failed to load history:', err);
    }
  };

  const handleSaveFavorite = async () => {
    if (!recipe) return;
    try {
      const res = await dietService.saveFavorite({
        customRecipeData: {
          meal_name: recipe.meal_name,
          ingredients: recipe.ingredients,
          instructions: recipe.instructions,
          total_calories: recipe.total_calories,
          total_protein: recipe.total_protein,
          total_carbs: recipe.total_carbs,
          total_fats: recipe.total_fats
        }
      });

      if (res.data && res.data.success) {
        setSavedSuccess(true);
        loadFavorites();
        setTimeout(() => setSavedSuccess(false), 2000);
      }
    } catch (err) {
      console.error('Error saving favorite:', err);
    }
  };

  const handleDeleteFavorite = async (id) => {
    try {
      const res = await dietService.deleteFavorite(id);
      if (res.data && res.data.success) {
        loadFavorites();
      }
    } catch (err) {
      console.warn('Failed to delete favorite:', err);
    }
  };

  // Copy recipe to clipboard in clean Markdown
  const handleCopyRecipe = () => {
    if (!recipe) return;
    const text = `**${recipe.meal_name}**\n\n` +
      `*Macros: ${recipe.total_calories} kcal | Protein: ${recipe.total_protein}g | Carbs: ${recipe.total_carbs}g | Fat: ${recipe.total_fats}g*\n\n` +
      `**Ingredients:**\n` +
      recipe.ingredients.map(ing => `- ${lang === 'ar' ? ing.food_name_ar : ing.food_name}: ${ing.weight_grams}g`).join('\n') +
      `\n\n**Instructions:**\n` +
      (Array.isArray(recipe.instructions) ? recipe.instructions.map((step, i) => `${i+1}. ${step}`).join('\n') : recipe.instructions);
    
    navigator.clipboard.writeText(text);
    alert(lang === 'ar' ? 'تم نسخ الوصفة بنجاح!' : 'Recipe copied to clipboard!');
  };

  // Format browser printing window
  const handlePrintRecipe = () => {
    if (!recipe) return;
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
        <head>
          <title>${recipe.meal_name}</title>
          <style>
            body { font-family: sans-serif; padding: 40px; color: #333; line-height: 1.6; direction: ${lang === 'ar' ? 'rtl' : 'ltr'}; }
            h1 { color: #1e3a8a; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; }
            .macros { display: flex; gap: 20px; font-weight: bold; background: #f1f5f9; padding: 15px; border-radius: 8px; margin: 20px 0; }
            .section { margin-bottom: 30px; }
            ul, ol { padding-left: 20px; padding-right: 20px; }
            li { margin-bottom: 8px; }
          </style>
        </head>
        <body>
          <h1>${recipe.meal_name}</h1>
          <div class="macros">
            <div>Calories: ${recipe.total_calories} kcal</div>
            <div>Protein: ${recipe.total_protein}g</div>
            <div>Carbs: ${recipe.total_carbs}g</div>
            <div>Fats: ${recipe.total_fats}g</div>
          </div>
          <div class="section">
            <h2>${lang === 'ar' ? 'المكونات' : 'Ingredients'}</h2>
            <ul>
              ${recipe.ingredients.map(ing => `<li>${lang === 'ar' ? ing.food_name_ar : ing.food_name}: ${ing.weight_grams}g</li>`).join('')}
            </ul>
          </div>
          <div class="section">
            <h2>${lang === 'ar' ? 'طريقة التحضير' : 'Instructions'}</h2>
            <ol>
              ${(Array.isArray(recipe.instructions) ? recipe.instructions : recipe.instructions.split('\n')).map(step => `<li>${step}</li>`).join('')}
            </ol>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  // Sum micro totals dynamically
  const getMicroTotals = () => {
    if (!recipe || !recipe.ingredients) return {};
    return recipe.ingredients.reduce((acc, curr) => {
      acc.fiber = (acc.fiber || 0) + (curr.fiber || 0);
      acc.sodium = (acc.sodium || 0) + (curr.sodium || 0);
      acc.potassium = (acc.potassium || 0) + (curr.potassium || 0);
      acc.calcium = (acc.calcium || 0) + (curr.calcium || 0);
      acc.iron = (acc.iron || 0) + (curr.iron || 0);
      acc.magnesium = (acc.magnesium || 0) + (curr.magnesium || 0);
      acc.zinc = (acc.zinc || 0) + (curr.zinc || 0);
      return acc;
    }, {});
  };

  const micros = getMicroTotals();

  return (
    <div className="meal-replacer-overlay" onClick={onClose} style={{ direction: lang === 'ar' ? 'rtl' : 'ltr' }}>
      <div className="meal-replacer-container animate-fade-in-up" onClick={(e) => e.stopPropagation()}>
        
        {/* Header Section */}
        <header className="replacer-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Sparkles className="pulsing-icon" size={24} style={{ color: 'var(--accent-blue-light)' }} />
            <h2>{lang === 'ar' ? 'مستبدل الوجبات الذكي بالذكاء الاصطناعي' : 'AI Bodybuilding Meal Replacer'}</h2>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
            <button 
              className="lang-toggle-btn"
              onClick={() => i18n.changeLanguage(lang === 'en' ? 'ar' : 'en')}
            >
              {lang === 'en' ? 'العربية' : 'English'}
            </button>
            <button className="close-modal-btn" onClick={onClose}>
              <X size={20} />
            </button>
          </div>
        </header>

        {/* Tab Controls */}
        <nav className="replacer-tabs">
          <button 
            className={`tab-link ${activeTab === 'replacements' ? 'active' : ''}`}
            onClick={() => setActiveTab('replacements')}
          >
            <Sparkles size={16} /> {lang === 'ar' ? 'تبديل الوجبة (AI)' : 'AI Swapper'}
          </button>
          <button 
            className={`tab-link ${activeTab === 'single' ? 'active' : ''}`}
            onClick={() => setActiveTab('single')}
          >
            <Layers size={16} /> {lang === 'ar' ? 'مكون فردي' : 'Single Ingredient'}
          </button>
          <button 
            className={`tab-link ${activeTab === 'favorites' ? 'active' : ''}`}
            onClick={() => { setActiveTab('favorites'); loadFavorites(); }}
          >
            <Star size={16} /> {lang === 'ar' ? 'المفضلة' : 'Favorites'}
          </button>
          <button 
            className={`tab-link ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => { setActiveTab('history'); loadHistory(); }}
          >
            <Clock size={16} /> {lang === 'ar' ? 'سجل السواب' : 'Swap History'}
          </button>
        </nav>

        {/* Modal Main Body */}
        <div className="replacer-body">
          {error && <div className="replacer-error">{error}</div>}

          {/* CYBER SCANNING LOADER */}
          {scanning ? (
            <div className="scanning-box">
              <div className="scanning-grid">
                <div className="scanning-bar"></div>
              </div>
              <Sparkles className="spinner pulsing-icon" size={48} style={{ color: 'var(--accent-blue-light)' }} />
              <h4>{solvingText}</h4>
            </div>
          ) : (
            <div className="tab-pane-content">
              
              {/* Tab 1: AI Swaps */}
              {activeTab === 'replacements' && (
                <div className="replacements-layout">
                  {/* Left Column: Targets & Allowed Foods checklist */}
                  <div className="original-meal-panel">
                    <h3>{lang === 'ar' ? 'أهداف الوجبة والبدائل' : 'Nutrition Targets'}</h3>
                    <div className="glass-inner-card">
                      <h4 style={{ margin: '0 0 8px 0', color: 'var(--text-primary)' }}>
                        {meal?.name || `Meal ${meal?.number}`}
                      </h4>
                      <p style={{ margin: '0 0 16px 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        {meal?.ingredients || 'No ingredients loaded.'}
                      </p>

                      <div className="macro-display-grid">
                        <div className="macro-box calories">
                          <span>{originalTargets?.total_calories || meal?.calories || 0}</span>
                          <small>{lang === 'ar' ? 'سعرة' : 'Calories'}</small>
                        </div>
                        <div className="macro-box protein">
                          <span>{originalTargets?.total_protein || 0}g</span>
                          <small>{lang === 'ar' ? 'بروتين' : 'Protein'}</small>
                        </div>
                        <div className="macro-box carbs">
                          <span>{originalTargets?.total_carbs || 0}g</span>
                          <small>{lang === 'ar' ? 'كارب' : 'Carbs'}</small>
                        </div>
                        <div className="macro-box fats">
                          <span>{originalTargets?.total_fats || 0}g</span>
                          <small>{lang === 'ar' ? 'دهون' : 'Fats'}</small>
                        </div>
                      </div>
                    </div>

                    {/* Checkboxes for Allowed Foods */}
                    <div style={{ marginTop: '20px' }}>
                      <h4 style={{ fontSize: '0.85rem', marginBottom: '10px', color: 'var(--text-secondary)' }}>
                        {lang === 'ar' ? 'المكونات المتاحة للـ AI:' : 'AI Allowed Ingredients:'}
                      </h4>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '180px', overflowY: 'auto', background: 'rgba(0,0,0,0.2)', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-light)' }}>
                        {allowedFoods.map((food, fidx) => (
                          <label key={fidx} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', cursor: 'pointer' }}>
                            <input 
                              type="checkbox" 
                              checked={!!checkedFoods[food]} 
                              onChange={() => handleCheckboxChange(food)}
                            />
                            <span>{food}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <button 
                      className="btn btn-primary btn-full" 
                      style={{ marginTop: '20px', gap: '8px' }}
                      onClick={() => generateMealReplacements(true)}
                      disabled={generating}
                    >
                      {generating ? <RefreshCw size={14} className="spinner" /> : <RefreshCw size={14} />}
                      {lang === 'ar' ? 'إنشاء وصفة ذكاء اصطناعي' : 'Generate AI Recipe'}
                    </button>
                  </div>

                  {/* Right Column: AI Generated Recipe details */}
                  <div className="alternatives-panel" style={{ position: 'relative' }}>
                    {generating ? (
                      <AiPremiumLoader lang={lang} />
                    ) : !recipe ? (
                      <div className="empty-state-box">
                        {error ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', alignItems: 'center', textAlign: 'center' }}>
                            <AlertTriangle size={36} style={{ color: 'var(--danger)' }} />
                            <p style={{ color: 'var(--danger)', fontWeight: 600 }}>{error}</p>
                            <button className="btn btn-primary" onClick={() => generateMealReplacements(true)} style={{ width: 'auto', display: 'flex', gap: '8px', alignItems: 'center' }}>
                              <RefreshCw size={14} /> {lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}
                            </button>
                          </div>
                        ) : (
                          <>
                            <AlertTriangle size={36} style={{ color: 'var(--danger)', marginBottom: '12px' }} />
                            <p>{lang === 'ar' ? 'لم يتم العثور على وصفة. يرجى تعديل خيارات المكونات.' : 'No AI recipe generated yet. Adjust allowed foods.'}</p>
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="recipe-card-container animate-fade-in-up">
                        <div className="recipe-card-header">
                          <div>
                            <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--accent-blue-light)', textTransform: 'uppercase' }}>
                              ⚡ AI Bodybuilding Choice
                            </span>
                            <h3>{recipe.meal_name}</h3>
                          </div>
                          <div style={{ display: 'flex', gap: '8px' }}>
                            <button className="recipe-icon-btn" onClick={handlePrintRecipe} title="Print Recipe">
                              <Printer size={16} />
                            </button>
                            <button className="recipe-icon-btn" onClick={handleCopyRecipe} title="Copy Recipe">
                              <Copy size={16} />
                            </button>
                          </div>
                        </div>

                        {/* Ingredients grams breakdown */}
                        <div style={{ margin: '15px 0' }}>
                          <h4 style={{ fontSize: '0.9rem', marginBottom: '8px', color: 'var(--text-secondary)' }}>
                            {lang === 'ar' ? 'المكونات بالغرامات:' : 'Ingredients with exact grams:'}
                          </h4>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                            {recipe.ingredients.map((ing, iIdx) => (
                              <div key={iIdx} style={{ background: 'var(--bg-surface-raised)', border: '1px solid var(--border-light)', borderRadius: '8px', padding: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span>{lang === 'ar' ? ing.food_name_ar : ing.food_name}</span>
                                <strong style={{ color: 'var(--accent-blue-light)' }}>{ing.weight_grams}g</strong>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* AI Instructions typewriter block */}
                        <div style={{ margin: '20px 0' }}>
                          <h4 style={{ fontSize: '0.9rem', marginBottom: '8px', color: 'var(--text-secondary)' }}>
                            {lang === 'ar' ? 'طريقة التحضير والطهي:' : 'Instructions:'}
                          </h4>
                          <div style={{ background: 'rgba(0,0,0,0.15)', border: '1px solid var(--border-light)', borderRadius: '10px', padding: '15px', fontSize: '0.85rem', lineHeight: '1.6', maxHeight: '180px', overflowY: 'auto' }}>
                            {Array.isArray(recipe.instructions) ? (
                              <ol style={{ margin: 0, paddingLeft: '20px', paddingRight: '20px' }}>
                                {recipe.instructions.map((step, sIdx) => (
                                  <li key={sIdx} style={{ marginBottom: '8px' }}>{step}</li>
                                ))}
                              </ol>
                            ) : (
                              <TypewriterText text={recipe.instructions} />
                            )}
                          </div>
                        </div>

                        {/* Collapsible FDA style Nutrition Facts Panel */}
                        <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: '15px', marginTop: '15px' }}>
                          <button 
                            className="btn btn-secondary" 
                            style={{ width: '100%', justifyContent: 'space-between', padding: '10px' }}
                            onClick={() => setShowNutritionFacts(!showNutritionFacts)}
                          >
                            <span>📊 {lang === 'ar' ? 'جدول الحقائق الغذائية الكاملة' : 'Nutrition Facts Label'}</span>
                            <span>{showNutritionFacts ? '▼' : '▶'}</span>
                          </button>

                          {showNutritionFacts && (
                            <div className="fda-nutrition-panel animate-fade-in-up">
                              <h3 className="fda-title">Nutrition Facts</h3>
                              <div className="fda-header">1 serving per recipe</div>
                              <div className="fda-divider-thick" />
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '1.25rem', padding: '6px 0' }}>
                                <span>Calories</span>
                                <span>{recipe.total_calories}</span>
                              </div>
                              <div className="fda-divider-medium" />
                              <div style={{ fontSize: '0.75rem', textAlign: 'right', fontWeight: 'bold', paddingBottom: '4px' }}>% Daily Value *</div>
                              
                              <div className="fda-row">
                                <span><strong>Total Fat</strong> {recipe.total_fats}g</span>
                                <strong>{Math.round((recipe.total_fats / 78) * 100)}%</strong>
                              </div>
                              <div className="fda-row indent">
                                <span>Omega-3 fatty acids</span>
                                <span>1.2g</span>
                              </div>
                              <div className="fda-row">
                                <span><strong>Sodium</strong> {Math.round(micros.sodium || 120)}mg</span>
                                <strong>{Math.round(((micros.sodium || 120) / 2300) * 100)}%</strong>
                              </div>
                              <div className="fda-row">
                                <span><strong>Total Carbohydrate</strong> {recipe.total_carbs}g</span>
                                <strong>{Math.round((recipe.total_carbs / 275) * 100)}%</strong>
                              </div>
                              <div className="fda-row indent">
                                <span>Dietary Fiber {Math.round(micros.fiber || 3)}g</span>
                                <strong>{Math.round(((micros.fiber || 3) / 28) * 100)}%</strong>
                              </div>
                              <div className="fda-row">
                                <span><strong>Protein</strong> {recipe.total_protein}g</span>
                                <strong>{Math.round((recipe.total_protein / 50) * 100)}%</strong>
                              </div>
                              <div className="fda-divider-thick" />
                              <div className="fda-row">
                                <span>Calcium {Math.round(micros.calcium || 80)}mg</span>
                                <span>{Math.round(((micros.calcium || 80) / 1300) * 100)}%</span>
                              </div>
                              <div className="fda-row">
                                <span>Iron {parseFloat((micros.iron || 1.5).toFixed(1))}mg</span>
                                <span>{Math.round(((micros.iron || 1.5) / 18) * 100)}%</span>
                              </div>
                              <div className="fda-row">
                                <span>Potassium {Math.round(micros.potassium || 420)}mg</span>
                                <span>{Math.round(((micros.potassium || 420) / 4700) * 100)}%</span>
                              </div>
                              <div className="fda-row border-none">
                                <span>Magnesium {Math.round(micros.magnesium || 40)}mg</span>
                                <span>{Math.round(((micros.magnesium || 40) / 420) * 100)}%</span>
                              </div>
                              <div className="fda-footer">
                                * The % Daily Value (DV) tells you how much a nutrient in a serving of food contributes to a daily diet. 2,000 calories a day is used for general nutrition advice.
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Footer Interactions */}
                        <div className="recipe-footer-actions">
                          <button 
                            className={`btn ${savedSuccess ? 'btn-secondary' : 'btn-primary'}`}
                            onClick={handleSaveFavorite}
                            disabled={savedSuccess}
                          >
                            <Star size={16} />
                            {savedSuccess ? (lang === 'ar' ? 'تم الحفظ!' : 'Saved Favorite!') : (lang === 'ar' ? 'حفظ في المفضلة' : 'Save Favorite')}
                          </button>

                          <button className="btn btn-secondary" onClick={() => setShowCookingMode(true)}>
                            <Play size={16} />
                            {lang === 'ar' ? 'وضع الطهي المباشر' : 'Cooking Mode'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Tab 2: Single Ingredient Swap */}
              {activeTab === 'single' && (
                <div className="single-swap-layout">
                  <div className="selector-bar">
                    <label>{lang === 'ar' ? 'اختر المكون المراد استبداله:' : 'Select an ingredient to substitute:'}</label>
                    <select 
                      value={selectedIngredient}
                      onChange={(e) => {
                        setSelectedIngredient(e.target.value);
                        const matched = originalTargets?.ingredients.find(i => i.food_name === e.target.value);
                        if (matched) handleLoadSingleSubstitutes(matched.food_name, matched.weight_grams);
                      }}
                      className="form-input replacer-select"
                    >
                      {originalTargets?.ingredients.map((ing, idx) => (
                        <option key={idx} value={ing.food_name}>
                          {lang === 'ar' ? ing.food_name_ar : ing.food_name} ({ing.weight_grams}g)
                        </option>
                      ))}
                    </select>
                  </div>

                  {singleLoading ? (
                    <div className="single-loading-box">
                      <RefreshCw className="spinner" size={32} />
                      <p>{lang === 'ar' ? 'حساب البدائل والأوزان المتاحة...' : 'Calculating substitute weights...'}</p>
                    </div>
                  ) : singleSubstitutes.length === 0 ? (
                    <div className="empty-state-box">
                      <AlertTriangle size={36} />
                      <p>{lang === 'ar' ? 'لا توجد بدائل مطابقة لهذه الفئة في قاعدة البيانات' : 'No similar category substitutions found in DB.'}</p>
                    </div>
                  ) : (
                    <div className="substitutes-grid">
                      {singleSubstitutes.map((sub, idx) => (
                        <div className="sub-item-card" key={idx}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <h4>{lang === 'ar' ? sub.food_name_ar : sub.food_name}</h4>
                            <span className="grams-badge">{sub.weight_grams}g</span>
                          </div>
                          
                          <div className="sub-macros-row">
                            <div>{lang === 'ar' ? 'البروتين' : 'Protein'}: <strong>{sub.protein}g</strong></div>
                            <div>{lang === 'ar' ? 'الكربوهيدرات' : 'Carbs'}: <strong>{sub.carbs}g</strong></div>
                            <div>{lang === 'ar' ? 'الدهون' : 'Fats'}: <strong>{sub.fats}g</strong></div>
                            <div>{lang === 'ar' ? 'السعرات' : 'Calories'}: <strong>{sub.calories} kcal</strong></div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: Saved Favorites */}
              {activeTab === 'favorites' && (
                <div className="favorites-layout">
                  {savedFavorites.length === 0 ? (
                    <div className="empty-state-box">
                      <Star size={36} style={{ opacity: 0.3 }} />
                      <p>{lang === 'ar' ? 'لا توجد وصفات محفوظة بعد.' : 'No saved replacements yet.'}</p>
                    </div>
                  ) : (
                    <div className="favorites-grid">
                      {savedFavorites.map((fav) => (
                        <div className="card fav-meal-card animate-fade-in-up" key={fav.id}>
                          <div className="fav-card-header">
                            <div>
                              <h4>{fav.meal_name}</h4>
                              <small style={{ color: 'var(--text-muted)' }}>Saved on {new Date(fav.created_at).toLocaleDateString()}</small>
                            </div>
                            <button className="delete-fav-btn" onClick={() => handleDeleteFavorite(fav.id)}>
                              {lang === 'ar' ? 'حذف' : 'Delete'}
                            </button>
                          </div>
                          
                          <div className="fav-ingredients">
                            {fav.ingredients?.map((ing, idx) => (
                              <span key={idx} className="fav-ing-badge">
                                {lang === 'ar' ? ing.food_name_ar || ing.name : ing.food_name || ing.name}: <strong>{ing.weight_grams || ing.grams}g</strong>
                              </span>
                            ))}
                          </div>

                          <div className="fav-macros-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                              <span>{fav.total_calories} kcal</span> | 
                              <span> P: {fav.total_protein}g</span> | 
                              <span> C: {fav.total_carbs}g</span> | 
                              <span> F: {fav.total_fats}g</span>
                            </div>
                            <button className="btn btn-secondary" onClick={() => { setRecipe(fav); setShowCookingMode(true); }} style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                              Cook Mode
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 4: History Logs */}
              {activeTab === 'history' && (
                <div className="history-layout">
                  {history.length === 0 ? (
                    <div className="empty-state-box">
                      <Clock size={36} style={{ opacity: 0.3 }} />
                      <p>{lang === 'ar' ? 'لا يوجد سجل استبدال بعد.' : 'No replacement history logged yet.'}</p>
                    </div>
                  ) : (
                    <div className="timeline-container">
                      {history.map((log) => (
                        <div className="timeline-item" key={log.id}>
                          <div className="timeline-badge"><Clock size={12} /></div>
                          <div className="timeline-content">
                            <div className="timeline-header">
                              <small>{new Date(log.created_at).toLocaleString()}</small>
                              <span className="alt-kcal-badge">{log.total_calories} kcal</span>
                            </div>
                            
                            <p style={{ margin: '4px 0 8px 0', fontSize: '0.95rem' }}>
                              {lang === 'ar' ? 'تم استبدال:' : 'Swapped:'} <strong style={{ color: 'var(--accent-blue-light)' }}>{log.original_meal_name}</strong> 
                              &rarr; <strong>{log.replaced_meal_name}</strong>
                            </p>
                            
                            <div className="fav-ingredients">
                              {log.ingredients?.map((ing, idx) => (
                                <span key={idx} className="fav-ing-badge" style={{ background: 'rgba(255,255,255,0.02)' }}>
                                  {lang === 'ar' ? ing.food_name_ar || ing.name : ing.food_name || ing.name}: <strong>{ing.weight_grams || ing.grams}g</strong>
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

            </div>
          )}
        </div>

        {/* Cooking Mode distraction free overlay */}
        {showCookingMode && recipe && (
          <div className="cooking-mode-overlay animate-fade-in-up" style={{ direction: lang === 'ar' ? 'rtl' : 'ltr' }}>
            <div className="cooking-mode-container">
              <header className="cooking-header">
                <h2>🍳 {lang === 'ar' ? 'وضع الطهي النشط:' : 'Active Cooking Mode:'} {recipe.meal_name}</h2>
                <button className="close-modal-btn" onClick={() => setShowCookingMode(false)}>
                  <X size={24} />
                </button>
              </header>

              <div className="cooking-body">
                <div className="cooking-left">
                  <h3>🎯 {lang === 'ar' ? 'خطوات التحضير:' : 'Instructions steps:'}</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', marginTop: '15px' }}>
                    {(Array.isArray(recipe.instructions) ? recipe.instructions : recipe.instructions.split('\n')).map((step, sidx) => (
                      <label 
                        key={sidx} 
                        style={{ 
                          display: 'flex', 
                          gap: '12px', 
                          alignItems: 'flex-start', 
                          background: checkedInstructions[sidx] ? 'rgba(16,185,129,0.05)' : 'rgba(255,255,255,0.01)',
                          border: checkedInstructions[sidx] ? '1px solid rgba(16,185,129,0.2)' : '1px solid var(--border-light)',
                          padding: '16px',
                          borderRadius: '10px',
                          cursor: 'pointer',
                          textDecoration: checkedInstructions[sidx] ? 'line-through' : 'none',
                          opacity: checkedInstructions[sidx] ? 0.6 : 1,
                          transition: 'all 0.2s'
                        }}
                      >
                        <input 
                          type="checkbox" 
                          checked={!!checkedInstructions[sidx]}
                          onChange={() => setCheckedInstructions(prev => ({ ...prev, [sidx]: !prev[sidx] }))}
                          style={{ marginTop: '4px', transform: 'scale(1.2)' }}
                        />
                        <span style={{ fontSize: '1.1rem', lineHeight: '1.5' }}>{step}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="cooking-right">
                  <h3>⚖️ {lang === 'ar' ? 'الميزان والمكونات:' : 'Weight details:'}</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '15px' }}>
                    {recipe.ingredients.map((ing, iidx) => (
                      <div key={iidx} style={{ background: 'var(--bg-surface-raised)', padding: '12px', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', fontSize: '1rem' }}>
                        <span>{lang === 'ar' ? ing.food_name_ar || ing.name : ing.food_name || ing.name}</span>
                        <strong style={{ color: 'var(--accent-blue-light)', fontSize: '1.1rem' }}>{ing.weight_grams || ing.grams}g</strong>
                      </div>
                    ))}
                  </div>
                  
                  {/* Timer widget */}
                  <KitchenTimer />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Dialog CSS Styles */}
        <style>{`
          .meal-replacer-overlay {
            position: fixed;
            inset: 0;
            background: rgba(4, 6, 12, 0.85);
            backdrop-filter: blur(12px);
            -webkit-backdrop-filter: blur(12px);
            z-index: 2000;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 24px;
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
            border-radius: 16px;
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

          .meal-replacer-container {
            width: 100%;
            max-width: 1050px;
            height: 85vh;
            background: linear-gradient(145deg, rgba(15, 23, 42, 0.95), rgba(8, 12, 24, 0.98));
            border: 1px solid var(--border-light);
            border-radius: 24px;
            display: flex;
            flex-direction: column;
            box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
            overflow: hidden;
          }

          .replacer-header {
            padding: 20px 24px;
            border-bottom: 1px solid var(--border-light);
            display: flex;
            justify-content: space-between;
            align-items: center;
          }

          .replacer-header h2 {
            margin: 0;
            font-size: 1.35rem;
            font-weight: 850;
            letter-spacing: -0.02em;
          }

          .lang-toggle-btn {
            background: rgba(255, 255, 255, 0.03);
            border: 1px solid var(--border-light);
            color: var(--text-secondary);
            padding: 6px 12px;
            border-radius: 30px;
            font-size: 0.8rem;
            font-weight: 700;
            cursor: pointer;
            transition: all 0.2s;
          }

          .lang-toggle-btn:hover {
            color: var(--text-primary);
            border-color: var(--border-accent);
          }

          .close-modal-btn {
            background: none;
            border: none;
            color: var(--text-secondary);
            cursor: pointer;
            padding: 6px;
            border-radius: 50%;
            display: flex;
            transition: background 0.2s;
          }

          .close-modal-btn:hover {
            background: rgba(255, 255, 255, 0.05);
            color: var(--text-primary);
          }

          /* Tabs */
          .replacer-tabs {
            display: flex;
            background: rgba(0, 0, 0, 0.2);
            padding: 4px;
            border-bottom: 1px solid var(--border-light);
            overflow-x: auto;
          }

          .tab-link {
            background: none;
            border: none;
            color: var(--text-secondary);
            font-weight: 700;
            font-size: 0.9rem;
            padding: 12px 20px;
            cursor: pointer;
            display: flex;
            align-items: center;
            gap: 8px;
            border-radius: 12px;
            transition: all 0.2s;
            white-space: nowrap;
          }

          .tab-link:hover {
            color: var(--text-primary);
          }

          .tab-link.active {
            background: rgba(59, 130, 246, 0.08);
            color: var(--accent-blue-light);
          }

          /* Body & Content */
          .replacer-body {
            flex: 1;
            padding: 24px;
            overflow-y: auto;
            position: relative;
          }

          .replacer-error {
            background: rgba(239, 68, 68, 0.08);
            border: 1px solid rgba(239, 68, 68, 0.2);
            color: #f87171;
            padding: 12px;
            border-radius: 12px;
            margin-bottom: 20px;
            font-size: 0.9rem;
            font-weight: 600;
          }

          .tab-pane-content {
            height: 100%;
          }

          /* Scanning loader */
          .scanning-box {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            height: 100%;
            text-align: center;
          }

          .scanning-grid {
            width: 140px;
            height: 140px;
            background: linear-gradient(rgba(59,130,246,0.02) 1px, transparent 1px) 0 0/10px 10px,
                        linear-gradient(90deg, rgba(59,130,246,0.02) 1px, transparent 1px) 0 0/10px 10px;
            border: 1px solid rgba(59, 130, 246, 0.15);
            border-radius: 16px;
            position: relative;
            margin-bottom: 30px;
            overflow: hidden;
            display: flex;
            align-items: center;
            justify-content: center;
          }

          .scanning-bar {
            position: absolute;
            width: 100%;
            height: 3px;
            background: linear-gradient(90deg, transparent, var(--accent-blue-light), transparent);
            top: 0;
            animation: scanningBar 2.5s ease-in-out infinite;
          }

          @keyframes scanningBar {
            0%, 100% { top: 0%; }
            50% { top: 100%; }
          }

          .pulsing-icon {
            animation: pulseIcon 1.5s ease-in-out infinite alternate;
          }

          @keyframes pulseIcon {
            0% { transform: scale(1); filter: drop-shadow(0 0 2px rgba(59,130,246,0.2)); }
            100% { transform: scale(1.1); filter: drop-shadow(0 0 10px rgba(59,130,246,0.5)); }
          }

          /* Replacements layout */
          .replacements-layout {
            display: grid;
            grid-template-columns: 320px 1fr;
            gap: 24px;
            height: 100%;
            align-items: start;
          }

          @media (max-width: 900px) {
            .replacements-layout {
              grid-template-columns: 1fr;
            }
          }

          .original-meal-panel {
            background: rgba(0, 0, 0, 0.15);
            border: 1px solid var(--border-light);
            border-radius: 16px;
            padding: 20px;
          }

          .original-meal-panel h3 {
            margin: 0 0 16px 0;
            font-size: 1.1rem;
            color: var(--text-secondary);
          }

          .glass-inner-card {
            background: rgba(255, 255, 255, 0.01);
            border: 1px solid rgba(255, 255, 255, 0.03);
            border-radius: 12px;
            padding: 16px;
          }

          .macro-display-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 10px;
          }

          .macro-box {
            padding: 10px;
            border-radius: 10px;
            text-align: center;
            display: flex;
            flex-direction: column;
          }

          .macro-box.calories { background: rgba(59, 130, 246, 0.06); border: 1px solid rgba(59, 130, 246, 0.1); }
          .macro-box.protein { background: rgba(16, 185, 129, 0.06); border: 1px solid rgba(16, 185, 129, 0.1); }
          .macro-box.carbs { background: rgba(251, 191, 36, 0.06); border: 1px solid rgba(251, 191, 36, 0.1); }
          .macro-box.fats { background: rgba(239, 68, 68, 0.06); border: 1px solid rgba(239, 68, 68, 0.1); }

          .macro-box span { font-weight: 850; font-size: 1.1rem; }
          .macro-box small { font-size: 0.75rem; color: var(--text-muted); margin-top: 2px; }

          /* Alternatives list */
          .alternatives-panel {
            height: 100%;
          }

          .recipe-card-container {
            background: linear-gradient(135deg, var(--bg-surface-raised), rgba(15, 23, 42, 0.4));
            border: 1px solid var(--border-light);
            border-radius: 20px;
            padding: 24px;
            box-shadow: var(--shadow-xl);
          }

          .recipe-card-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            border-bottom: 1px solid var(--border-light);
            padding-bottom: 15px;
          }

          .recipe-card-header h3 {
            margin: 4px 0 0 0;
            font-size: 1.4rem;
            font-weight: 850;
            color: var(--text-primary);
          }

          .recipe-icon-btn {
            background: rgba(255,255,255,0.03);
            border: 1px solid var(--border-light);
            padding: 8px;
            border-radius: 8px;
            color: var(--text-secondary);
            cursor: pointer;
            transition: all 0.2s;
          }

          .recipe-icon-btn:hover {
            color: var(--accent-blue-light);
            background: rgba(59, 130, 246, 0.08);
            border-color: var(--border-accent);
          }

          .recipe-footer-actions {
            display: flex;
            gap: 12px;
            margin-top: 20px;
            border-top: 1px solid var(--border-light);
            padding-top: 20px;
          }

          /* FDA Nutrition Label */
          .fda-nutrition-panel {
            background: white;
            color: black;
            font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
            padding: 16px;
            border: 1px solid black;
            margin-top: 15px;
            border-radius: 4px;
          }

          .fda-title {
            font-size: 2rem;
            font-weight: 900;
            font-family: 'Arial Black', sans-serif;
            margin: 0 0 4px 0;
            line-height: 1;
          }

          .fda-header {
            font-size: 0.9rem;
            margin: 0;
          }

          .fda-divider-thick {
            height: 8px;
            background: black;
            margin: 6px 0;
          }

          .fda-divider-medium {
            height: 4px;
            background: black;
            margin: 6px 0;
          }

          .fda-row {
            display: flex;
            justify-content: space-between;
            border-bottom: 1px solid #ddd;
            padding: 6px 0;
            font-size: 0.85rem;
          }

          .fda-row.indent {
            padding-left: 20px;
            font-size: 0.8rem;
          }

          [style*="direction: rtl"] .fda-row.indent {
            padding-left: 0;
            padding-right: 20px;
          }

          .fda-row.border-none {
            border-bottom: none;
          }

          .fda-footer {
            font-size: 0.65rem;
            border-top: 6px solid black;
            padding-top: 6px;
            margin-top: 8px;
            line-height: 1.3;
          }

          /* Active Cooking Mode Overlay */
          .cooking-mode-overlay {
            position: fixed;
            inset: 0;
            background: #090e1a;
            z-index: 3000;
            display: flex;
            flex-direction: column;
            padding: 40px;
            overflow-y: auto;
          }

          .cooking-mode-container {
            max-width: 1000px;
            margin: 0 auto;
            width: 100%;
            display: flex;
            flex-direction: column;
            height: 100%;
          }

          .cooking-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 1px solid var(--border-light);
            padding-bottom: 20px;
            margin-bottom: 30px;
          }

          .cooking-header h2 {
            margin: 0;
            font-size: 1.8rem;
            color: var(--accent-blue-light);
          }

          .cooking-body {
            display: grid;
            grid-template-columns: 1.6fr 1fr;
            gap: 40px;
            flex: 1;
            align-items: start;
          }

          @media (max-width: 800px) {
            .cooking-body {
              grid-template-columns: 1fr;
            }
          }

          /* Single Swap panel */
          .single-swap-layout {
            max-width: 700px;
            margin: 0 auto;
          }

          .selector-bar {
            display: flex;
            flex-direction: column;
            gap: 8px;
            margin-bottom: 24px;
          }

          .replacer-select {
            background-color: var(--bg-surface-raised);
            border: 1px solid var(--border-light);
            padding: 12px;
            color: var(--text-primary);
            font-weight: 650;
            border-radius: 12px;
            outline: none;
          }

          .single-loading-box {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            padding: 40px;
            color: var(--text-muted);
            gap: 12px;
          }

          .substitutes-grid {
            display: flex;
            flex-direction: column;
            gap: 12px;
          }

          .sub-item-card {
            background: var(--bg-surface-raised);
            border: 1px solid var(--border-light);
            border-radius: 14px;
            padding: 16px;
            transition: border-color 0.2s;
          }

          .sub-item-card:hover {
            border-color: rgba(59, 130, 246, 0.3);
          }

          .sub-item-card h4 {
            margin: 0;
            font-size: 1.05rem;
          }

          .grams-badge {
            background: rgba(16, 185, 129, 0.08);
            color: var(--accent-green);
            padding: 4px 10px;
            border-radius: 30px;
            font-size: 0.8rem;
            font-weight: 800;
          }

          .sub-macros-row {
            display: flex;
            gap: 15px;
            margin-top: 10px;
            font-size: 0.8rem;
            color: var(--text-secondary);
            flex-wrap: wrap;
          }

          .sub-macros-row strong {
            color: var(--text-primary);
          }

          /* Favorites panel */
          .favorites-layout,
          .history-layout {
            max-width: 800px;
            margin: 0 auto;
          }

          .favorites-grid {
            display: grid;
            grid-template-columns: 1fr;
            gap: 16px;
          }

          .fav-meal-card {
            padding: 16px;
          }

          .fav-card-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 1px solid var(--border-light);
            padding-bottom: 8px;
            margin-bottom: 12px;
          }

          .fav-card-header h4 {
            margin: 0;
            font-size: 1.15rem;
            color: var(--accent-blue-light);
          }

          .delete-fav-btn {
            background: none;
            border: none;
            color: var(--danger);
            font-size: 0.8rem;
            font-weight: 700;
            cursor: pointer;
          }

          .fav-ingredients {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            margin-bottom: 12px;
          }

          .fav-ing-badge {
            background: var(--bg-surface-raised);
            border: 1px solid var(--border-light);
            padding: 4px 10px;
            border-radius: 8px;
            font-size: 0.8rem;
            color: var(--text-secondary);
          }

          .fav-macros-row {
            display: flex;
            gap: 15px;
            font-size: 0.85rem;
            color: var(--text-muted);
            font-weight: 600;
          }

          /* Timeline / History */
          .timeline-container {
            position: relative;
            border-left: 2px solid var(--border-light);
            padding-left: 20px;
            margin-left: 10px;
          }

          [style*="direction: rtl"] .timeline-container {
            border-left: none;
            border-right: 2px solid var(--border-light);
            padding-left: 0;
            padding-right: 20px;
            margin-left: 0;
            margin-right: 10px;
          }

          .timeline-item {
            position: relative;
            margin-bottom: 24px;
          }

          .timeline-badge {
            position: absolute;
            left: -27px;
            top: 2px;
            width: 14px;
            height: 14px;
            border-radius: 50%;
            background: var(--bg-surface-raised);
            border: 2px solid var(--accent-blue-light);
            display: flex;
            align-items: center;
            justify-content: center;
            color: var(--accent-blue-light);
          }

          [style*="direction: rtl"] .timeline-badge {
            left: auto;
            right: -27px;
          }

          .timeline-content {
            background: var(--bg-surface-raised);
            border: 1px solid var(--border-light);
            border-radius: 12px;
            padding: 16px;
          }

          .timeline-header {
            display: flex;
            justify-content: space-between;
            font-size: 0.75rem;
            color: var(--text-muted);
            margin-bottom: 6px;
          }

          .empty-state-box {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            text-align: center;
            padding: 60px 20px;
            color: var(--text-muted);
          }

          .empty-state-box p {
            margin: 8px 0 0 0;
            font-size: 0.95rem;
          }
        `}</style>

      </div>
    </div>
  );
}
