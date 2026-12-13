/**
 * Google Gemini client (REST, no SDK).
 *
 * Config (backend/.env):
 *   GEMINI_API_KEY   - key from https://aistudio.google.com/app/apikey
 *   GEMINI_MODEL     - optional, defaults to gemini-2.5-flash
 *
 * The key never leaves the server. Every call returns parsed JSON or throws;
 * there are no silent "fake AI" fallbacks here - callers decide what to do
 * when AI is unavailable (see services/nutritionEngine.js).
 */

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_MODEL = 'gemini-2.5-flash';
const REQUEST_TIMEOUT_MS = 25000;
const STATUS_CACHE_MS = 10 * 60 * 1000;

const apiKey = () => {
  const k = (process.env.GEMINI_API_KEY || '').trim();
  return k && k !== 'YOUR_API_KEY_HERE' ? k : null;
};
const modelName = () => (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim();

function isConfigured() {
  return !!apiKey();
}

class AiUnavailableError extends Error {
  constructor(message, reason) {
    super(message);
    this.name = 'AiUnavailableError';
    this.reason = reason; // not_configured | invalid_key | quota | model | network | bad_response
  }
}

const classify = (status, body) => {
  const msg = body?.error?.message || '';
  if (status === 400 && /api key/i.test(msg)) return 'invalid_key';
  if (status === 401 || status === 403) return 'invalid_key';
  if (status === 404) return 'model';
  if (status === 429) return 'quota';
  return 'network';
};

let statusCache = null; // { at, value }

/**
 * Cheap connectivity check (models.get - no tokens consumed). Cached for 10 min.
 * @returns {Promise<{available:boolean, configured:boolean, model:string, reason?:string, message?:string}>}
 */
async function getStatus({ force = false } = {}) {
  const model = modelName();
  if (!isConfigured()) {
    return { available: false, configured: false, model, reason: 'not_configured', message: 'GEMINI_API_KEY is not set in backend/.env' };
  }
  if (!force && statusCache && Date.now() - statusCache.at < STATUS_CACHE_MS && statusCache.value.model === model) {
    return statusCache.value;
  }
  let value;
  try {
    const r = await fetch(`${API_BASE}/models/${encodeURIComponent(model)}`, {
      headers: { 'x-goog-api-key': apiKey() },
      signal: AbortSignal.timeout(8000)
    });
    if (r.ok) {
      value = { available: true, configured: true, model };
    } else {
      const body = await r.json().catch(() => ({}));
      value = { available: false, configured: true, model, reason: classify(r.status, body), message: body?.error?.message || `HTTP ${r.status}` };
    }
  } catch (e) {
    value = { available: false, configured: true, model, reason: 'network', message: e.message };
  }
  statusCache = { at: Date.now(), value };
  return value;
}

/**
 * Ask Gemini for a JSON object that follows `schema` (OpenAPI-style subset).
 */
async function generateJson({ system, prompt, schema, temperature = 0.8, images = [] }) {
  if (!isConfigured()) throw new AiUnavailableError('AI is not configured', 'not_configured');
  const model = modelName();
  let r;
  try {
    r = await fetch(`${API_BASE}/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey() },
      signal: AbortSignal.timeout(images.length ? REQUEST_TIMEOUT_MS * 2 : REQUEST_TIMEOUT_MS),
      body: JSON.stringify({
        systemInstruction: system ? { parts: [{ text: system }] } : undefined,
        // images: [{ mimeType, data (base64) }] for vision requests
        contents: [{ role: 'user', parts: [...images.map((im) => ({ inlineData: { mimeType: im.mimeType, data: im.data } })), { text: prompt }] }],
        generationConfig: {
          temperature,
          responseMimeType: 'application/json',
          responseSchema: schema
        }
      })
    });
  } catch (e) {
    throw new AiUnavailableError(`AI request failed: ${e.message}`, 'network');
  }
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    const reason = classify(r.status, body);
    statusCache = { at: Date.now(), value: { available: false, configured: true, model, reason, message: body?.error?.message } };
    throw new AiUnavailableError(body?.error?.message || `AI request failed (HTTP ${r.status})`, reason);
  }
  const text = body?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  try {
    return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    throw new AiUnavailableError('AI returned an unreadable response', 'bad_response');
  }
}

/**
 * Ask Gemini to design a meal from a list of foods that exist in our database.
 * Gemini only chooses foods and writes the recipe; gram amounts are calculated
 * afterwards by the nutrition engine so macros are always exact.
 */
async function designMeal({ targets, candidates, mealType, preferences, language }) {
  const lang = language === 'ar' ? 'Arabic' : 'English';
  const system =
    'You are a sports nutritionist and chef working for a professional online fitness coach. ' +
    'You design realistic, tasty, home-cookable meals for clients. You never invent foods: ' +
    'you only pick ingredients from the provided list, using their exact names.';
  const prompt = [
    `Design ONE ${mealType || 'main'} meal. Write all text in ${lang}.`,
    `Macro targets for the whole meal: ${targets.protein} g protein, ${targets.carbs} g carbs, ${targets.fats} g fat (~${targets.calories} kcal).`,
    preferences?.style ? `Cuisine / style preference: ${preferences.style}.` : '',
    preferences?.exclude?.length ? `The client does NOT eat: ${preferences.exclude.join(', ')}.` : '',
    'Pick 3 to 5 ingredients from this list (use the exact "name" values):',
    candidates.map((c) => `- ${c.name} [${c.category}]`).join('\n'),
    'Include at least one protein source, and make the combination a dish people actually cook.',
    'Do NOT write gram amounts anywhere - quantities are calculated separately.',
    'Instructions: 3-6 short, practical steps.'
  ].filter(Boolean).join('\n');

  const schema = {
    type: 'OBJECT',
    properties: {
      meal_name: { type: 'STRING' },
      description: { type: 'STRING' },
      ingredients: { type: 'ARRAY', items: { type: 'STRING' } },
      instructions: { type: 'ARRAY', items: { type: 'STRING' } },
      prep_minutes: { type: 'INTEGER' },
      coach_tip: { type: 'STRING' }
    },
    required: ['meal_name', 'ingredients', 'instructions']
  };
  return generateJson({ system, prompt, schema, temperature: 0.9 });
}

module.exports = {
  isConfigured,
  getStatus,
  generateJson,
  designMeal,
  AiUnavailableError,
  modelName
};
