const pool = require('../backend/config/database');

const run = async () => {
  try {
    const res = await pool.query('SELECT id, exercise_name, video_url FROM workout_exercises');
    console.log('Workout Exercises in Database:');
    console.log(JSON.stringify(res.rows, null, 2));
    await pool.end();
  } catch (err) {
    console.error('Error:', err);
  }
};

run();
