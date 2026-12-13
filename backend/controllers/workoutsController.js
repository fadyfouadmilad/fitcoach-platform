const workoutService = require('../services/workoutService');
const { sendSuccess, sendError } = require('../utils/response');

const getMyWorkout = async (req, res) => {
  try {
    const clientId = req.user.id;
    const plan = await workoutService.getClientWorkout(clientId);
    return sendSuccess(res, plan, 'Workout plan retrieved successfully');
  } catch (error) {
    console.error('Controller getMyWorkout error:', error);
    return sendError(res, 'Failed to retrieve workout plan', 500);
  }
};

const completeExercise = async (req, res) => {
  try {
    const clientId = req.user.id;
    const { exerciseId } = req.params;
    const { completedSets, completedReps, notes } = req.body;

    const data = await workoutService.completeExercise({
      clientId,
      exerciseId,
      completedSets,
      completedReps,
      notes
    });

    return sendSuccess(res, data, 'Exercise marked as completed', 201);
  } catch (error) {
    console.error('Controller completeExercise error:', error);
    return sendError(res, error.message || 'Failed to complete exercise', error.statusCode || 500);
  }
};

const completeWorkout = async (req, res) => {
  try {
    const clientId = req.user.id;
    const { workoutPlanId, dayName, durationSeconds, caloriesBurned, completedExercisesCount, totalExercisesCount } = req.body;

    const data = await workoutService.completeWorkoutSession({
      clientId,
      workoutPlanId,
      dayName,
      durationSeconds,
      caloriesBurned,
      completedExercisesCount,
      totalExercisesCount
    });

    return sendSuccess(res, data, 'Workout session completion logged successfully', 201);
  } catch (error) {
    console.error('Controller completeWorkout error:', error);
    return sendError(res, error.message || 'Failed to log workout session completion', 500);
  }
};

const getWorkoutHistory = async (req, res) => {
  try {
    const clientId = req.user.id;
    const data = await workoutService.getWorkoutHistory(clientId);
    return sendSuccess(res, data, 'Workout history retrieved successfully');
  } catch (error) {
    console.error('Controller getWorkoutHistory error:', error);
    return sendError(res, 'Failed to fetch workout history', 500);
  }
};

const getWorkoutsForClient = async (req, res) => {
  try {
    const { clientId } = req.params;
    const data = await workoutService.getWorkoutsForClient(clientId);
    return sendSuccess(res, data, 'Client workouts list retrieved successfully');
  } catch (error) {
    console.error('Controller getWorkoutsForClient error:', error);
    return sendError(res, 'Failed to fetch client workouts', 500);
  }
};

const createWorkoutForClient = async (req, res) => {
  try {
    const coachId = req.user.id;
    const { clientId } = req.params;
    const { 
      cycleName, cycle_name,
      cycleDurationDays, cycle_duration_days,
      totalSessions, total_sessions,
      weekly_days, weeklyDays,
      exercises, days 
    } = req.body;

    const finalCycleName = cycleName || cycle_name || 'Workout Plan';
    const finalCycleDuration = cycleDurationDays || cycle_duration_days || 30;
    const finalTotalSessions = totalSessions || total_sessions || 12;

    // Parse sets/reps helper
    const parseSetsReps = (val) => {
      if (!val) return null;
      const str = String(val).trim();
      if (str.includes('-')) {
        const firstNum = parseInt(str.split('-')[0]);
        return isNaN(firstNum) ? null : firstNum;
      }
      const num = parseInt(str);
      return isNaN(num) ? null : num;
    };

    let finalExercises = [];
    if (Array.isArray(days) && days.length > 0) {
      const WEEKDAY_MAP = { Sunday:0, Monday:1, Tuesday:2, Wednesday:3, Thursday:4, Friday:5, Saturday:6 };
      for (let dayIdx = 0; dayIdx < days.length; dayIdx++) {
        const dayObj = days[dayIdx];
        const exList = Array.isArray(dayObj.exercisesForDay)
          ? dayObj.exercisesForDay
          : Array.isArray(dayObj.exercises)
            ? dayObj.exercises
            : [];
        let numericDay = dayIdx;
        if (dayObj.day && typeof dayObj.day === 'string') {
          if (WEEKDAY_MAP[dayObj.day] !== undefined) numericDay = WEEKDAY_MAP[dayObj.day];
        }
        exList.forEach((ex, idx) => {
          finalExercises.push({
            day_number: numericDay,
            exercise_number: idx + 1,
            exercise_name: ex.name || ex.exercise_name || 'Unnamed',
            sets: parseSetsReps(ex.sets),
            reps: parseSetsReps(ex.reps),
            rest_seconds: ex.rest_seconds ? parseInt(ex.rest_seconds) : null,
            notes: ex.notes || ex.description_en || null,
            video_url: ex.video_url || null
          });
        });
      }
    } else if (Array.isArray(exercises)) {
      finalExercises = exercises.map((ex, idx) => ({
        day_number: ex.day_number || 0,
        exercise_number: ex.exercise_number || idx + 1,
        exercise_name: ex.exercise_name || ex.name || 'Unnamed',
        sets: parseSetsReps(ex.sets),
        reps: parseSetsReps(ex.reps),
        rest_seconds: ex.rest_seconds ? parseInt(ex.rest_seconds) : null,
        notes: ex.notes || ex.description_en || null,
        video_url: ex.video_url || null
      }));
    }

    const data = await workoutService.createWorkoutForClient({
      coachId,
      clientId,
      cycleName: finalCycleName,
      cycleDurationDays: finalCycleDuration,
      totalSessions: finalTotalSessions,
      weekly_days: weekly_days || weeklyDays || [],
      exercises: finalExercises
    });

    return sendSuccess(res, data, 'Workout plan created and assigned successfully', 201);
  } catch (error) {
    console.error('Controller createWorkoutForClient error:', error);
    return sendError(res, error.message || 'Failed to assign workout plan', error.statusCode || 500);
  }
};

module.exports = {
  getMyWorkout,
  completeExercise,
  completeWorkout,
  getWorkoutHistory,
  getWorkoutsForClient,
  createWorkoutForClient
};
