const pool = require('../backend/config/database');

(async function(){
  try{
    console.log('Connecting to DB...');
    const res = await pool.query(`SELECT ca.id, ca.coach_id, ca.player_id, ca.workout_plan_id, ca.diet_plan_id, ca.notes, ca.updated_at, u.first_name, u.last_name FROM coach_assignments ca JOIN users u ON ca.player_id = u.id ORDER BY ca.updated_at DESC LIMIT 50`);
    console.log('Recent coach_assignments (latest 50):');
    console.table(res.rows);

    // collect plan ids
    const workoutIds = res.rows.map(r=>r.workout_plan_id).filter(Boolean);
    const dietIds = res.rows.map(r=>r.diet_plan_id).filter(Boolean);

    if (workoutIds.length){
      const w = await pool.query('SELECT id, subscription_id, coach_id, created_at FROM workout_plans WHERE id MEMBER OF (CAST($1 AS JSON))', [workoutIds]);
      console.log('Workout plans:');
      console.table(w.rows);

      const ex = await pool.query('SELECT * FROM workout_exercises WHERE workout_plan_id MEMBER OF (CAST($1 AS JSON)) ORDER BY workout_plan_id, day_number, exercise_number', [workoutIds]);
      console.log('Workout exercises (sample):', ex.rows.length);
      console.log(ex.rows.slice(0,20));
    } else {
      console.log('No workout_plan_id found in recent assignments.');
    }

    if (dietIds.length){
      const d = await pool.query('SELECT id, subscription_id, coach_id, created_at FROM diet_plans WHERE id MEMBER OF (CAST($1 AS JSON))', [dietIds]);
      console.log('Diet plans:');
      console.table(d.rows);

      const meals = await pool.query('SELECT * FROM diet_meals WHERE diet_plan_id MEMBER OF (CAST($1 AS JSON)) ORDER BY diet_plan_id, meal_number', [dietIds]);
      console.log('Diet meals (sample):', meals.rows.length);
      console.log(meals.rows.slice(0,20));
    } else {
      console.log('No diet_plan_id found in recent assignments.');
    }

    // Check subscriptions referencing plan ids
    const subs = await pool.query('SELECT id, client_id, coach_id, workout_plan_id, diet_plan_id, created_at FROM subscriptions ORDER BY created_at DESC LIMIT 50');
    console.log('Recent subscriptions:');
    console.table(subs.rows);

    process.exit(0);
  } catch (err){
    console.error('DB inspect error:', err);
    process.exit(1);
  }
})();
