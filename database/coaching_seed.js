/**
 * Starter content for the coaching features (idempotent):
 * - exercise library (names, muscles, cues in English and Arabic; the coach adds videos)
 * - a few plan templates
 * Called from database/init.js.
 */
const EXERCISES = [
  ['Barbell Bench Press', 'بنش برس بالبار', 'chest', 'triceps, front delts', 'barbell', 'Feet flat, shoulder blades squeezed together. Lower the bar to mid-chest with control, elbows about 45°. Press up and slightly back.', 'القدمين ثابتين على الأرض ولوحي الكتف مضمومين. انزل بالبار لمنتصف الصدر بتحكم والكوع بزاوية 45 تقريبًا. ادفع لأعلى وللخلف قليلًا.'],
  ['Incline Dumbbell Press', 'ضغط دمبل مائل', 'chest', 'front delts, triceps', 'dumbbell', 'Bench at 30°. Lower the dumbbells to upper chest, keep wrists stacked over elbows, press without clanking at the top.', 'البنش بزاوية 30. انزل بالدمبل لأعلى الصدر مع ثبات الرسغ فوق الكوع واضغط بدون ما الدمبلز تخبط في بعض.'],
  ['Push-up', 'ضغط', 'chest', 'triceps, core', 'bodyweight', 'Body in one straight line, hands under shoulders. Lower until chest nearly touches the floor, push back up without sagging hips.', 'الجسم في خط مستقيم واليدين تحت الكتف. انزل لحد ما الصدر يقرب من الأرض واطلع بدون ما الحوض ينزل.'],
  ['Cable Fly', 'تفتيح كابل', 'chest', 'front delts', 'cable', 'Slight bend in the elbows that stays fixed. Bring hands together in a hugging arc and squeeze the chest for one second.', 'ثني بسيط وثابت في الكوع. اجمع اليدين في حركة حضن واعصر الصدر ثانية.'],
  ['Pull-up', 'عقلة', 'back', 'biceps, rear delts', 'bodyweight', 'Start from a dead hang, pull the chest toward the bar by driving elbows down. Lower all the way with control.', 'ابدأ من تعلق كامل واسحب صدرك ناحية البار بدفع الكوع لتحت. انزل للآخر بتحكم.'],
  ['Lat Pulldown', 'سحب أمامي', 'back', 'biceps', 'machine', 'Lean back slightly, pull the bar to upper chest, squeeze the lats, control the bar back up to a full stretch.', 'ميل بسيط للخلف، اسحب البار لأعلى الصدر واعصر الظهر ورجّع البار ببطء لحد الإطالة الكاملة.'],
  ['Barbell Row', 'تجديف بالبار', 'back', 'rear delts, biceps', 'barbell', 'Hinge to ~45°, neutral spine. Row the bar to the lower ribs, pause, lower under control. No jerking with the hips.', 'انحني لحوالي 45 والظهر مستقيم. اسحب البار لأسفل الضلوع ووقف لحظة وانزل بتحكم بدون مرجحة.'],
  ['Seated Cable Row', 'تجديف كابل جالس', 'back', 'biceps, rear delts', 'cable', 'Chest up, pull the handle to the stomach, squeeze shoulder blades together, let them stretch forward on the way back.', 'الصدر لفوق، اسحب المقبض للبطن واضغط لوحي الكتف، وخليهم يتمدوا لقدام وانت راجع.'],
  ['Deadlift', 'ديدليفت', 'back', 'glutes, hamstrings', 'barbell', 'Bar over mid-foot, brace hard, push the floor away and keep the bar close to the legs. Lock out with glutes, not by leaning back.', 'البار فوق منتصف القدم، شد البطن وادفع الأرض بعيد والبار قريب من رجلك. اقفل الحركة بالمؤخرة مش بالميل للخلف.'],
  ['Overhead Press', 'ضغط أكتاف بالبار', 'shoulders', 'triceps, core', 'barbell', 'Squeeze glutes and brace. Press the bar straight up, moving the head back then through once the bar passes the face.', 'اعصر المؤخرة وشد البطن. ادفع البار لفوق في خط مستقيم وحرّك راسك للخلف ثم لقدام بعد ما البار يعدي الوش.'],
  ['Dumbbell Lateral Raise', 'رفرفة جانبي دمبل', 'shoulders', null, 'dumbbell', 'Slight lean forward, raise the dumbbells out to shoulder height leading with the elbows. Slow on the way down.', 'ميل بسيط لقدام، ارفع الدمبل للجنب لمستوى الكتف والكوع هو اللي بيقود. انزل ببطء.'],
  ['Face Pull', 'فيس بول', 'shoulders', 'rear delts, upper back', 'cable', 'Rope at face height. Pull toward the eyes, elbows high, rotate the hands back at the end.', 'الحبل في مستوى الوش. اسحب ناحية العين والكوع عالي ولف اليدين للخلف في آخر الحركة.'],
  ['Barbell Curl', 'بايسبس بالبار', 'biceps', 'forearms', 'barbell', 'Elbows pinned to the sides. Curl without swinging, squeeze at the top, lower in 2-3 seconds.', 'الكوع ثابت جنب الجسم. ارفع بدون مرجحة واعصر فوق وانزل في 2-3 ثواني.'],
  ['Hammer Curl', 'هامر', 'biceps', 'forearms', 'dumbbell', 'Palms facing each other. Curl with control, keep the upper arm still.', 'الكفين في مواجهة بعض. ارفع بتحكم والدراع العلوي ثابت.'],
  ['Triceps Pushdown', 'ترايسبس كابل', 'triceps', null, 'cable', 'Elbows tucked at your sides. Push down until arms are straight, squeeze, return to 90° only.', 'الكوع ملزوق في الجنب. ادفع لتحت لحد ما الدراع يفرد واعصر وارجع لحد زاوية 90 بس.'],
  ['Overhead Triceps Extension', 'ترايسبس خلف الرأس', 'triceps', null, 'dumbbell', 'Elbows point forward and stay narrow. Lower behind the head for a deep stretch, extend fully.', 'الكوع لقدام وقريب من بعض. انزل خلف الراس لإطالة كاملة وافرد للآخر.'],
  ['Back Squat', 'سكوات بالبار', 'quads', 'glutes, core', 'barbell', 'Brace, sit down between the hips, knees track over toes. Hit at least parallel, drive up keeping the chest proud.', 'شد البطن وانزل بين الحوض والركبة في اتجاه أصابع القدم. انزل للموازي على الأقل واطلع والصدر لفوق.'],
  ['Leg Press', 'دفع رجل', 'quads', 'glutes', 'machine', 'Feet shoulder-width. Lower until knees reach ~90° without the lower back lifting off the pad. Don\'t lock the knees.', 'القدمين بعرض الكتف. انزل لحد زاوية 90 تقريبًا بدون ما أسفل الظهر يترفع. ماتقفلش الركبة.'],
  ['Walking Lunge', 'طعنات مشي', 'quads', 'glutes', 'dumbbell', 'Long step, back knee nearly touches the floor, torso upright. Push through the front heel.', 'خطوة طويلة والركبة الخلفية تقرب من الأرض والجسم مستقيم. ادفع بكعب الرجل الأمامية.'],
  ['Leg Extension', 'رفرفة أمامي', 'quads', null, 'machine', 'Pad above the ankles. Extend fully, squeeze one second, lower slowly.', 'المسند فوق الكاحل. افرد للآخر واعصر ثانية وانزل ببطء.'],
  ['Romanian Deadlift', 'ديدليفت روماني', 'hamstrings', 'glutes, lower back', 'barbell', 'Soft knees, push the hips back and slide the bar down the thighs until you feel a strong hamstring stretch. Neutral spine.', 'ركبة مثنية بسيط، ارجع بالحوض للخلف والبار ينزل على الفخذ لحد ما تحس بشد في الخلفية. الظهر مستقيم.'],
  ['Lying Leg Curl', 'رفرفة خلفي', 'hamstrings', null, 'machine', 'Hips pressed into the pad. Curl the heels to the glutes, control the way down.', 'الحوض ملزوق في المسند. اسحب الكعب ناحية المؤخرة وانزل بتحكم.'],
  ['Hip Thrust', 'هيب ثرست', 'glutes', 'hamstrings', 'barbell', 'Upper back on the bench, chin tucked. Drive through heels to full hip extension, squeeze glutes 1 second.', 'أعلى الظهر على البنش والدقن لتحت. ادفع بالكعب لحد فرد الحوض واعصر المؤخرة ثانية.'],
  ['Standing Calf Raise', 'سمانة واقف', 'calves', null, 'machine', 'Full stretch at the bottom, pause, rise as high as possible, pause again.', 'إطالة كاملة تحت ووقفة، اطلع لأعلى نقطة ووقفة تاني.'],
  ['Plank', 'بلانك', 'core', 'shoulders', 'bodyweight', 'Elbows under shoulders, squeeze glutes and abs, body in a straight line. Breathe normally.', 'الكوع تحت الكتف، اعصر البطن والمؤخرة والجسم خط مستقيم. اتنفس طبيعي.'],
  ['Hanging Leg Raise', 'رفع رجل معلق', 'core', 'hip flexors', 'bodyweight', 'Hang still, curl the pelvis up as you raise the legs. No swinging.', 'اتعلق بثبات وارفع الحوض مع الرجل. بدون مرجحة.'],
  ['Cable Crunch', 'كرانش كابل', 'core', null, 'cable', 'Kneel, rope by the head. Crunch the ribs toward the hips, the hips stay still.', 'اركع والحبل جنب الراس. اثني الضلوع ناحية الحوض والحوض ثابت.'],
  ['Kettlebell Swing', 'سوينج كيتل بل', 'full_body', 'glutes, hamstrings', 'kettlebell', 'Hinge, hike the bell back, snap the hips forward. Arms only guide the bell to chest height.', 'انحني وارجع الكيتل بين الرجلين وادفع الحوض لقدام بقوة. الدراع بيوجه الكيتل بس لمستوى الصدر.'],
  ['Burpee', 'بيربي', 'cardio', 'full body', 'bodyweight', 'Squat, jump feet back to a plank, chest to floor, jump feet in, jump up. Keep a steady rhythm.', 'سكوات، ارجع برجلك لوضع البلانك، الصدر للأرض، ارجع برجلك واقفز لفوق. حافظ على إيقاع ثابت.'],
  ['Treadmill Incline Walk', 'مشي مائل على السير', 'cardio', null, 'machine', 'Incline 8-12%, brisk pace, do not hold the rails. Aim for a pace you can talk at.', 'ميل 8-12% بسرعة نشطة وبدون مسك الجوانب. سرعة تقدر تتكلم فيها.']
];

const TEMPLATES = [
  {
    type: 'workout',
    name: 'Fat loss – beginner (3 days full body)',
    description: '3 full-body sessions a week. Moderate volume, simple movements.',
    payload: {
      cycle_name: 'Fat loss – beginner',
      selectedDays: ['Sunday', 'Tuesday', 'Thursday'],
      schedule: {
        Sunday: [['Back Squat', '3', '10'], ['Push-up', '3', '10'], ['Lat Pulldown', '3', '12'], ['Romanian Deadlift', '3', '10'], ['Plank', '3', '30s'], ['Treadmill Incline Walk', '1', '15 min']],
        Tuesday: [['Leg Press', '3', '12'], ['Incline Dumbbell Press', '3', '10'], ['Seated Cable Row', '3', '12'], ['Walking Lunge', '3', '10'], ['Dumbbell Lateral Raise', '3', '15'], ['Burpee', '3', '8']],
        Thursday: [['Romanian Deadlift', '3', '10'], ['Overhead Press', '3', '8'], ['Lat Pulldown', '3', '12'], ['Hip Thrust', '3', '12'], ['Cable Crunch', '3', '15'], ['Treadmill Incline Walk', '1', '20 min']],
        Monday: [], Wednesday: [], Friday: [], Saturday: []
      }
    }
  },
  {
    type: 'workout',
    name: 'Hypertrophy – Push / Pull / Legs',
    description: '6-day PPL for intermediate lifters. Repeat the 3 days twice a week.',
    payload: {
      cycle_name: 'Hypertrophy PPL',
      selectedDays: ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
      schedule: {
        Saturday: [['Barbell Bench Press', '4', '6-8'], ['Incline Dumbbell Press', '3', '8-10'], ['Overhead Press', '3', '8'], ['Dumbbell Lateral Raise', '4', '12-15'], ['Triceps Pushdown', '3', '12'], ['Overhead Triceps Extension', '3', '12']],
        Sunday: [['Deadlift', '3', '5'], ['Pull-up', '4', '6-10'], ['Barbell Row', '3', '8'], ['Face Pull', '3', '15'], ['Barbell Curl', '3', '10'], ['Hammer Curl', '3', '12']],
        Monday: [['Back Squat', '4', '6-8'], ['Romanian Deadlift', '3', '8'], ['Leg Press', '3', '12'], ['Lying Leg Curl', '3', '12'], ['Standing Calf Raise', '4', '12'], ['Hanging Leg Raise', '3', '12']],
        Tuesday: [['Incline Dumbbell Press', '4', '8-10'], ['Cable Fly', '3', '12-15'], ['Overhead Press', '3', '10'], ['Dumbbell Lateral Raise', '4', '15'], ['Triceps Pushdown', '3', '15']],
        Wednesday: [['Lat Pulldown', '4', '10'], ['Seated Cable Row', '3', '10'], ['Face Pull', '3', '15'], ['Barbell Curl', '3', '10'], ['Hammer Curl', '3', '12']],
        Thursday: [['Leg Press', '4', '10'], ['Walking Lunge', '3', '12'], ['Leg Extension', '3', '15'], ['Hip Thrust', '3', '10'], ['Standing Calf Raise', '4', '15'], ['Cable Crunch', '3', '15']],
        Friday: []
      }
    }
  },
  {
    type: 'diet',
    name: 'Fat loss – 1800 kcal (high protein)',
    description: '4 meals, ~40% protein. Simple Egyptian-friendly foods.',
    payload: {
      title: 'Fat loss – 1800 kcal',
      total_calories: 1800,
      meals: [
        { name: 'Breakfast', calories: 420, description: 'Scrambled eggs with oats on the side', ingredients: '3 eggs, 50g oats, 1 apple' },
        { name: 'Lunch', calories: 560, description: 'Grilled chicken with rice and salad', ingredients: '200g Chicken Breast, 120g White Rice, 150g Mixed Salad, 5g Olive Oil' },
        { name: 'Snack', calories: 280, description: 'Shake and nuts', ingredients: '30g Whey Protein, 250ml Skimmed Milk, 15g Almonds' },
        { name: 'Dinner', calories: 540, description: 'Fish with sweet potatoes and vegetables', ingredients: '200g Tilapia, 200g Sweet Potatoes, 150g Spinach, 5g Olive Oil' }
      ]
    }
  },
  {
    type: 'diet',
    name: 'Lean bulk – 2800 kcal',
    description: '5 meals for steady muscle gain (~0.25 kg/week).',
    payload: {
      title: 'Lean bulk – 2800 kcal',
      total_calories: 2800,
      meals: [
        { name: 'Breakfast', calories: 650, description: 'Oats with milk, eggs and banana', ingredients: '80g oats, 250ml Skimmed Milk, 3 eggs, 1 banana' },
        { name: 'Lunch', calories: 750, description: 'Beef with rice', ingredients: '200g Beef Tenderloin, 200g White Rice, 150g Mixed Salad, 10g Olive Oil' },
        { name: 'Pre-workout', calories: 350, description: 'Oats with peanut butter and banana', ingredients: '50g oats, 20g Peanut Butter, 1 banana' },
        { name: 'Post-workout', calories: 300, description: 'Protein shake', ingredients: '30g Whey Protein, 300ml Skimmed Milk' },
        { name: 'Dinner', calories: 750, description: 'Chicken pasta', ingredients: '200g Chicken Breast, 120g Pasta, 15g Olive Oil, 100g Spinach' }
      ]
    }
  }
];

const toWorkoutPayload = (p) => ({
  ...p,
  schedule: Object.fromEntries(Object.entries(p.schedule).map(([day, list]) => [
    day,
    list.map(([exercise_name, sets, reps]) => ({ exercise_name, sets, reps, rest_seconds: 75, notes: null, video_url: null }))
  ]))
});

async function seedCoaching(pool) {
  for (const [name_en, name_ar, muscle, secondary, equipment, cues_en, cues_ar] of EXERCISES) {
    await pool.query(
      `INSERT IGNORE INTO exercise_library (name_en, name_ar, muscle_group, secondary_muscles, equipment, cues_en, cues_ar)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [name_en, name_ar, muscle, secondary, equipment, cues_en, cues_ar]
    );
  }
  const coach = await pool.query('SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1', [(process.env.CAPTAIN_EMAIL || 'captain@fitness.com').toLowerCase()]);
  const coachId = coach.rows[0]?.id;
  const existing = await pool.query('SELECT COUNT(*) AS n FROM plan_templates');
  if (coachId && parseInt(existing.rows[0].n, 10) === 0) {
    for (const t of TEMPLATES) {
      await pool.query(
        'INSERT INTO plan_templates (coach_id, type, name, description, payload) VALUES ($1,$2,$3,$4,$5)',
        [coachId, t.type, t.name, t.description, t.type === 'workout' ? toWorkoutPayload(t.payload) : t.payload]
      );
    }
  }
  console.log(`✅ Coaching content ensured (${EXERCISES.length} exercises${coachId ? ', templates' : ''})`);
}

module.exports = { seedCoaching };
