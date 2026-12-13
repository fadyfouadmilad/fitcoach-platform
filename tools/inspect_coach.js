let pool;
const fs = require('fs');
try{
  pool = require('../backend/config/database');
} catch(e){
  const OUT = 'tools/inspect_coach_output.json';
  const out = { error: 'Failed to require DB pool', message: e.message, stack: e.stack };
  try { fs.writeFileSync(OUT, JSON.stringify(out, null, 2)); } catch(_){}
  console.error('Failed to require DB pool:', e.message);
  process.exit(1);
}
const OUT = 'tools/inspect_coach_output.json';

(async function(){
  try{
    const email = 'fadyfouad012@gmail.com';
    const out = { coachEmail: email, timestamp: new Date().toISOString() };

    const userRes = await pool.query('SELECT id, email, first_name, last_name FROM users WHERE LOWER(email) = $1 LIMIT 1', [email.toLowerCase()]);
    if (!userRes.rows.length) {
      out.error = 'Coach not found';
      fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
      console.log('Wrote output to', OUT);
      return process.exit(0);
    }
    const coach = userRes.rows[0];
    out.coach = coach;

    let assignRes;
    try{
      assignRes = await pool.query('SELECT ca.id, ca.player_id, ca.workout_plan_id, ca.diet_plan_id, ca.notes, ca.updated_at, u.first_name as player_first, u.last_name as player_last, u.email as player_email FROM coach_assignments ca JOIN users u ON ca.player_id = u.id WHERE ca.coach_id = $1 ORDER BY ca.updated_at DESC LIMIT 200', [coach.id]);
      out.assignments_source = 'coach_assignments';
      out.assignments = assignRes.rows.map(r => ({ id: r.id, player_id: r.player_id, player_first: r.player_first, player_last: r.player_last, player_email: r.player_email, workout_plan_id: r.workout_plan_id, diet_plan_id: r.diet_plan_id, updated_at: r.updated_at }));
    } catch (e) {
      // fallback when coach_assignments table doesn't exist
      out.assignments_source = 'subscriptions_fallback';
      const subsRes = await pool.query('SELECT s.id as subscription_id, s.client_id, s.coach_id, s.created_at, s.status, u.first_name as player_first, u.last_name as player_last, u.email as player_email FROM subscriptions s JOIN users u ON s.client_id = u.id WHERE s.coach_id = $1 ORDER BY s.created_at DESC LIMIT 200', [coach.id]);
      assignRes = subsRes;
      out.assignments = subsRes.rows.map(r => ({ id: r.subscription_id, player_id: r.client_id, player_first: r.player_first, player_last: r.player_last, player_email: r.player_email, workout_plan_id: null, diet_plan_id: null, updated_at: r.created_at }));
    }

    let workoutIds = [];
    let dietIds = [];
    try {
      workoutIds = [...new Set(assignRes.rows.map(r=>r.workout_plan_id).filter(Boolean))];
      dietIds = [...new Set(assignRes.rows.map(r=>r.diet_plan_id).filter(Boolean))];
    } catch(e){
      workoutIds = [];
      dietIds = [];
    }

    // If no plan ids discovered from assignments/subscriptions, fall back to coach-created plans
    if (!workoutIds.length){
      const wp = await pool.query('SELECT id, subscription_id, coach_id, created_at, cycle_name FROM workout_plans WHERE coach_id = $1 ORDER BY created_at DESC LIMIT 200', [coach.id]);
      out.workout_plans = wp.rows;
      workoutIds = wp.rows.map(r=>r.id);
    }
    if (!dietIds.length){
      const dp = await pool.query('SELECT id, subscription_id, coach_id, created_at, title_ar FROM diet_plans WHERE coach_id = $1 ORDER BY created_at DESC LIMIT 200', [coach.id]);
      out.diet_plans = dp.rows;
      dietIds = dp.rows.map(r=>r.id);
    }

    if (workoutIds.length){
      const w = out.workout_plans && out.workout_plans.length ? out.workout_plans : (await pool.query('SELECT id, subscription_id, coach_id, created_at, cycle_name FROM workout_plans WHERE id MEMBER OF (CAST($1 AS JSON))', [workoutIds])).rows;
      out.workout_plans = w;
      const ex = await pool.query('SELECT workout_plan_id, id, day_number, exercise_number, exercise_name, sets, reps FROM workout_exercises WHERE workout_plan_id MEMBER OF (CAST($1 AS JSON)) ORDER BY workout_plan_id, day_number, exercise_number', [workoutIds]);
      out.exercises = ex.rows;
    } else {
      out.workout_plans = out.workout_plans || [];
      out.exercises = [];
    }

    if (dietIds.length){
      const d = out.diet_plans && out.diet_plans.length ? out.diet_plans : (await pool.query('SELECT id, subscription_id, coach_id, created_at, title_ar FROM diet_plans WHERE id MEMBER OF (CAST($1 AS JSON))', [dietIds])).rows;
      out.diet_plans = d;
      const meals = await pool.query('SELECT diet_plan_id, id, meal_number, meal_name_ar, calories FROM diet_meals WHERE diet_plan_id MEMBER OF (CAST($1 AS JSON)) ORDER BY diet_plan_id, meal_number', [dietIds]);
      out.meals = meals.rows;
    } else {
      out.diet_plans = out.diet_plans || [];
      out.meals = [];
    }

    const clientIds = [...new Set(assignRes.rows.map(r=>r.player_id))];
    if (clientIds.length){
      const subs = await pool.query('SELECT * FROM subscriptions WHERE client_id MEMBER OF (CAST($1 AS JSON)) ORDER BY created_at DESC LIMIT 200', [clientIds]);
      out.subscriptions = subs.rows.map(s=>({id:s.id, client_id:s.client_id, coach_id:s.coach_id, workout_plan_id:s.workout_plan_id, diet_plan_id:s.diet_plan_id, status:s.status, created_at:s.created_at}));
    } else {
      out.subscriptions = [];
    }

    fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
    console.log('Wrote output to', OUT);
    process.exit(0);
  } catch (err){
    const out = { error: err.message || String(err), stack: err.stack };
    fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
    console.error('inspect_coach error:', err);
    process.exit(1);
  }
})();
