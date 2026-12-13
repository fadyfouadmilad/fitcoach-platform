-- =============================================================================
-- Fitness Coaching Platform - MySQL 8 schema
--
-- Consolidates what used to be spread across database/init.js,
-- database/nutrition_init.js, backend/config/cms-init.js,
-- backend/migrations/addRBAC.js, the add_* / fix_schema migration scripts
-- and the ad-hoc ALTER TABLEs that ran at server start-up.
--
-- Safe to re-run: every table uses CREATE TABLE IF NOT EXISTS.
-- Apply with:  npm run db:init
-- =============================================================================

SET NAMES utf8mb4;

-- -----------------------------------------------------------------------------
-- Users & authentication
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(255) NULL,
  username VARCHAR(255) NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NULL,              -- NULL for Google/Facebook sign-ups
  first_name VARCHAR(50) NULL,
  last_name VARCHAR(50) NULL,
  phone VARCHAR(20) NULL,
  facebook_profile VARCHAR(500) NULL,
  user_type VARCHAR(20) DEFAULT 'client',
  role VARCHAR(20) DEFAULT 'player',
  assignment_status VARCHAR(20) DEFAULT 'unassigned',
  assigned_coach_id INT NULL,
  email_verified BOOLEAN DEFAULT FALSE,
  email_verified_at DATETIME NULL,
  phone_verified BOOLEAN DEFAULT FALSE,
  account_status VARCHAR(20) DEFAULT 'pending',
  email_verification_token VARCHAR(255) NULL,
  email_token_expires_at DATETIME NULL,
  otp_code_hash VARCHAR(255) NULL,
  otp_expires_at DATETIME NULL,
  otp_attempts INT DEFAULT 0,
  last_otp_sent_at DATETIME NULL,
  -- subscription cache (kept in sync by controllers)
  subscription_start DATETIME NULL,
  subscription_end DATETIME NULL,
  subscription_cycle VARCHAR(50) NULL,
  nutrition_plan TEXT NULL,
  training_goals TEXT NULL,
  subscription_status VARCHAR(20) DEFAULT 'inactive',
  -- client profile
  age INT NULL,
  gender VARCHAR(20) NULL,
  height DOUBLE NULL,
  country VARCHAR(100) NULL,
  city VARCHAR(100) NULL,
  client_tags VARCHAR(255) DEFAULT '',
  ai_features_enabled BOOLEAN DEFAULT TRUE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  last_login_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_username (username),
  UNIQUE KEY uq_users_email_token (email_verification_token),
  KEY idx_users_role (role),
  KEY idx_users_assignment_status (assignment_status),
  CONSTRAINT fk_users_assigned_coach FOREIGN KEY (assigned_coach_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS email_verification_logs (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NULL,
  email VARCHAR(255) NOT NULL,
  token_hash VARCHAR(255) NOT NULL,
  sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  verified_at DATETIME NULL,
  expires_at DATETIME NOT NULL,
  ip_address VARCHAR(45) NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_evl_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS otp_verification_logs (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NULL,
  phone VARCHAR(20) NOT NULL,
  otp_hash VARCHAR(255) NOT NULL,
  sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  verified_at DATETIME NULL,
  expires_at DATETIME NOT NULL,
  attempts INT DEFAULT 0,
  ip_address VARCHAR(45) NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_ovl_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS login_attempts (
  id INT NOT NULL AUTO_INCREMENT,
  email VARCHAR(255) NOT NULL,
  ip_address VARCHAR(45) NOT NULL,
  user_agent TEXT NULL,
  status VARCHAR(20) DEFAULT 'failed',
  session_id VARCHAR(255) NULL,
  attempted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_login_attempts_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_sessions (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NULL,
  token_hash VARCHAR(255) NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL,
  ip_address VARCHAR(45) NULL,
  user_agent TEXT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_user_sessions_token (token_hash),
  CONSTRAINT fk_user_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS coach_profile (
  id INT NOT NULL AUTO_INCREMENT,
  coach_id INT NULL,
  bio_en TEXT NULL,
  bio_ar TEXT NULL,
  experience_years INT NULL,
  specialization VARCHAR(255) NULL,
  verification_status VARCHAR(50) DEFAULT 'pending',
  verified_at DATETIME NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_coach_profile_coach (coach_id),
  CONSTRAINT fk_coach_profile_user FOREIGN KEY (coach_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- -----------------------------------------------------------------------------
-- Content
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS news (
  id INT NOT NULL AUTO_INCREMENT,
  title_en VARCHAR(255) NOT NULL,
  title_ar VARCHAR(255) NOT NULL,
  content_en TEXT NOT NULL,
  content_ar TEXT NOT NULL,
  category VARCHAR(100) NULL,
  image_url VARCHAR(255) NULL,
  author_id INT NULL,
  status VARCHAR(50) DEFAULT 'draft',            -- draft | published | archived
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  published_at DATETIME NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_news_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- -----------------------------------------------------------------------------
-- Subscriptions, plans and tracking
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS subscriptions (
  id INT NOT NULL AUTO_INCREMENT,
  client_id INT NOT NULL,
  coach_id INT NOT NULL,
  plan_type VARCHAR(50) NOT NULL,
  price DOUBLE NOT NULL,
  duration_days INT NOT NULL,
  start_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  end_date DATETIME NOT NULL,
  status VARCHAR(50) DEFAULT 'active',           -- active | expired | cancelled | inactive
  workout_plan_id INT NULL,                      -- FK added by database/init.js (circular reference)
  diet_plan_id INT NULL,                         -- FK added by database/init.js (circular reference)
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_subscriptions_client (client_id),
  KEY idx_subscriptions_coach (coach_id),
  CONSTRAINT fk_subscriptions_client FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_subscriptions_coach FOREIGN KEY (coach_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS workout_plans (
  id INT NOT NULL AUTO_INCREMENT,
  subscription_id INT NOT NULL,
  client_id INT NULL,
  coach_id INT NOT NULL,
  cycle_name VARCHAR(100) NULL,
  cycle_duration_days INT NULL,
  total_sessions INT NULL,
  completed_sessions INT DEFAULT 0,
  weekly_structure JSON NULL,
  status VARCHAR(50) DEFAULT 'active',           -- active | completed | archived
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_workout_plans_subscription (subscription_id),
  KEY idx_workout_plans_client (client_id),
  CONSTRAINT fk_workout_plans_subscription FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE CASCADE,
  CONSTRAINT fk_workout_plans_client FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_workout_plans_coach FOREIGN KEY (coach_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS workout_exercises (
  id INT NOT NULL AUTO_INCREMENT,
  workout_plan_id INT NOT NULL,
  client_id INT NULL,
  day_number INT NOT NULL,
  exercise_number INT NOT NULL,
  exercise_name VARCHAR(255) NOT NULL,
  description_en TEXT NULL,
  description_ar TEXT NULL,
  sets INT NULL,
  reps INT NULL,
  rest_seconds INT NULL,
  video_url VARCHAR(1000) NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_workout_exercises_plan (workout_plan_id),
  KEY idx_workout_exercises_client (client_id),
  CONSTRAINT fk_workout_exercises_plan FOREIGN KEY (workout_plan_id) REFERENCES workout_plans(id) ON DELETE CASCADE,
  CONSTRAINT fk_workout_exercises_client FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS diet_plans (
  id INT NOT NULL AUTO_INCREMENT,
  subscription_id INT NOT NULL,
  client_id INT NULL,
  coach_id INT NOT NULL,
  title_ar TEXT NOT NULL,
  description_ar TEXT NULL,
  total_calories INT NULL,
  carbs_percentage INT NULL,
  protein_percentage INT NULL,
  fat_percentage INT NULL,
  number_of_meals INT NULL,
  notes_ar TEXT NULL,
  status VARCHAR(50) DEFAULT 'active',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_diet_plans_subscription (subscription_id),
  KEY idx_diet_plans_client (client_id),
  CONSTRAINT fk_diet_plans_subscription FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE CASCADE,
  CONSTRAINT fk_diet_plans_client FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_diet_plans_coach FOREIGN KEY (coach_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS diet_meals (
  id INT NOT NULL AUTO_INCREMENT,
  diet_plan_id INT NOT NULL,
  client_id INT NULL,
  meal_number INT NOT NULL,
  meal_name_ar VARCHAR(255) NOT NULL,
  description_ar TEXT NULL,
  ingredients_ar TEXT NULL,
  calories INT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_diet_meals_plan (diet_plan_id),
  KEY idx_diet_meals_client (client_id),
  CONSTRAINT fk_diet_meals_plan FOREIGN KEY (diet_plan_id) REFERENCES diet_plans(id) ON DELETE CASCADE,
  CONSTRAINT fk_diet_meals_client FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS coach_assignments (
  id INT NOT NULL AUTO_INCREMENT,
  coach_id INT NOT NULL,
  player_id INT NOT NULL,
  workout_plan_id INT NULL,
  diet_plan_id INT NULL,
  status VARCHAR(20) DEFAULT 'active',
  notes TEXT NULL,
  assigned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_coach_player (coach_id, player_id),
  KEY idx_coach_assignments_coach (coach_id),
  KEY idx_coach_assignments_player (player_id),
  CONSTRAINT fk_ca_coach FOREIGN KEY (coach_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ca_player FOREIGN KEY (player_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ca_workout_plan FOREIGN KEY (workout_plan_id) REFERENCES workout_plans(id) ON DELETE SET NULL,
  CONSTRAINT fk_ca_diet_plan FOREIGN KEY (diet_plan_id) REFERENCES diet_plans(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS weight_tracking (
  id INT NOT NULL AUTO_INCREMENT,
  client_id INT NOT NULL,
  coach_id INT NOT NULL,
  weight DOUBLE NOT NULL,
  body_fat_percentage DOUBLE NULL,
  muscles_percentage DOUBLE NULL,
  water_percentage DOUBLE NULL,
  notes TEXT NULL,
  recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_weight_tracking_client (client_id),
  CONSTRAINT fk_weight_tracking_client FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_weight_tracking_coach FOREIGN KEY (coach_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS completed_workouts (
  id INT NOT NULL AUTO_INCREMENT,
  workout_exercise_id INT NOT NULL,
  client_id INT NOT NULL,
  completed_sets INT NULL,
  completed_reps INT NULL,
  notes TEXT NULL,
  completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_completed_workouts_client (client_id),
  CONSTRAINT fk_cw_exercise FOREIGN KEY (workout_exercise_id) REFERENCES workout_exercises(id) ON DELETE CASCADE,
  CONSTRAINT fk_cw_client FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS workout_progress (
  id INT NOT NULL AUTO_INCREMENT,
  client_id INT NOT NULL,
  workout_plan_id INT NOT NULL,
  day_name VARCHAR(50) NOT NULL,
  duration_seconds INT NOT NULL,
  calories_burned INT DEFAULT 0,
  completed_exercises_count INT DEFAULT 0,
  total_exercises_count INT DEFAULT 0,
  completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_workout_progress_client (client_id),
  CONSTRAINT fk_wp_client FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_wp_plan FOREIGN KEY (workout_plan_id) REFERENCES workout_plans(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS notifications (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  notification_type VARCHAR(100) NULL,
  title_en VARCHAR(255) NULL,
  title_ar VARCHAR(255) NULL,
  message_en TEXT NULL,
  message_ar TEXT NULL,
  link_url VARCHAR(500) NULL,
  is_read BOOLEAN DEFAULT FALSE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notifications_user (user_id),
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS activity_logs (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  action VARCHAR(255) NULL,
  resource_type VARCHAR(100) NULL,
  resource_id INT NULL,
  details JSON NULL,
  ip_address VARCHAR(45) NULL,
  user_agent TEXT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_activity_logs_user (user_id),
  CONSTRAINT fk_activity_logs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- -----------------------------------------------------------------------------
-- AI features
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ai_requests (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  request_type VARCHAR(50) NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_ai_requests_user_date (user_id, created_at),
  CONSTRAINT fk_ai_requests_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS client_recipes (
  id INT NOT NULL AUTO_INCREMENT,
  client_id INT NOT NULL,
  meal_name VARCHAR(255) NULL,
  ingredients TEXT NULL,
  instructions TEXT NULL,
  protein DECIMAL(10,2) NULL,
  carbs DECIMAL(10,2) NULL,
  fats DECIMAL(10,2) NULL,
  calories INT NULL,
  meal_type VARCHAR(20) NULL,
  source VARCHAR(20) NULL,              -- ai | engine
  details JSON NULL,                    -- full structured recipe (ingredients with grams, steps, coach tip)
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_client_recipes_client (client_id),
  CONSTRAINT fk_client_recipes_client FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- -----------------------------------------------------------------------------
-- Nutrition database (seeded by database/nutrition_init.js)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS food_categories (
  id INT NOT NULL AUTO_INCREMENT,
  name_en VARCHAR(255) NOT NULL,
  name_ar VARCHAR(255) NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS foods (
  id INT NOT NULL AUTO_INCREMENT,
  english_name VARCHAR(255) NOT NULL,
  arabic_name VARCHAR(255) NOT NULL,
  scientific_name VARCHAR(255) NULL,
  category VARCHAR(50) NOT NULL,
  subcategory VARCHAR(50) NULL,
  serving_size DOUBLE NOT NULL DEFAULT 100,
  serving_unit VARCHAR(50) NOT NULL DEFAULT 'grams',
  weight DOUBLE NOT NULL DEFAULT 100,
  calories DOUBLE NOT NULL DEFAULT 0,
  protein DOUBLE NOT NULL DEFAULT 0,
  carbs DOUBLE NOT NULL DEFAULT 0,
  fat DOUBLE NOT NULL DEFAULT 0,
  fiber DOUBLE NOT NULL DEFAULT 0,
  sugar DOUBLE NOT NULL DEFAULT 0,
  sodium DOUBLE NOT NULL DEFAULT 0,
  potassium DOUBLE NOT NULL DEFAULT 0,
  calcium DOUBLE NOT NULL DEFAULT 0,
  iron DOUBLE NOT NULL DEFAULT 0,
  magnesium DOUBLE NOT NULL DEFAULT 0,
  phosphorus DOUBLE NOT NULL DEFAULT 0,
  zinc DOUBLE NOT NULL DEFAULT 0,
  vitamin_a DOUBLE NOT NULL DEFAULT 0,
  vitamin_b1 DOUBLE NOT NULL DEFAULT 0,
  vitamin_b2 DOUBLE NOT NULL DEFAULT 0,
  vitamin_b3 DOUBLE NOT NULL DEFAULT 0,
  vitamin_b6 DOUBLE NOT NULL DEFAULT 0,
  vitamin_b12 DOUBLE NOT NULL DEFAULT 0,
  vitamin_c DOUBLE NOT NULL DEFAULT 0,
  vitamin_d DOUBLE NOT NULL DEFAULT 0,
  vitamin_e DOUBLE NOT NULL DEFAULT 0,
  vitamin_k DOUBLE NOT NULL DEFAULT 0,
  omega3 DOUBLE NOT NULL DEFAULT 0,
  omega6 DOUBLE NOT NULL DEFAULT 0,
  cholesterol DOUBLE NOT NULL DEFAULT 0,
  water DOUBLE NOT NULL DEFAULT 0,
  glycemic_index DOUBLE NOT NULL DEFAULT 0,
  glycemic_load DOUBLE NOT NULL DEFAULT 0,
  food_image VARCHAR(255) NULL,
  barcode VARCHAR(100) NULL,
  is_halal BOOLEAN DEFAULT TRUE,
  is_vegetarian BOOLEAN DEFAULT FALSE,
  is_vegan BOOLEAN DEFAULT FALSE,
  is_gluten_free BOOLEAN DEFAULT FALSE,
  is_lactose_free BOOLEAN DEFAULT FALSE,
  description TEXT NULL,
  benefits TEXT NULL,
  warnings TEXT NULL,
  storage TEXT NULL,
  shelf_life VARCHAR(100) NULL,
  recommended_portion VARCHAR(100) NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_foods_english_name (english_name),
  KEY idx_foods_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS recipes (
  id INT NOT NULL AUTO_INCREMENT,
  meal_name VARCHAR(255) NOT NULL,
  ingredients TEXT NOT NULL,
  ingredient_grams JSON NOT NULL,
  instructions TEXT NOT NULL,
  protein DOUBLE NOT NULL,
  carbs DOUBLE NOT NULL,
  fat DOUBLE NOT NULL,
  calories DOUBLE NOT NULL,
  difficulty VARCHAR(50) DEFAULT 'medium',
  meal_type VARCHAR(50) DEFAULT 'lunch',
  image VARCHAR(255) NULL,
  estimated_time INT DEFAULT 30,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_recipes_macros (calories, protein, carbs, fat)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS recipe_ingredients (
  recipe_id INT NOT NULL,
  food_id INT NOT NULL,
  amount_grams DOUBLE NOT NULL,
  PRIMARY KEY (recipe_id, food_id),
  CONSTRAINT fk_ri_recipe FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE,
  CONSTRAINT fk_ri_food FOREIGN KEY (food_id) REFERENCES foods(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS food_substitutions (
  id INT NOT NULL AUTO_INCREMENT,
  food_id INT NULL,
  substitute_food_id INT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_food_substitution (food_id, substitute_food_id),
  CONSTRAINT fk_fs_food FOREIGN KEY (food_id) REFERENCES foods(id) ON DELETE CASCADE,
  CONSTRAINT fk_fs_substitute FOREIGN KEY (substitute_food_id) REFERENCES foods(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS generated_recipes (
  id INT NOT NULL AUTO_INCREMENT,
  protein_target DOUBLE NOT NULL,
  carbs_target DOUBLE NOT NULL,
  fat_target DOUBLE NOT NULL,
  calories_target DOUBLE NOT NULL,
  allowed_foods JSON NOT NULL,
  recipe_data JSON NOT NULL,
  language VARCHAR(10) NOT NULL DEFAULT 'en',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_gen_recipes_targets (calories_target, protein_target)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS meal_history (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NULL,
  meal_name VARCHAR(255) NOT NULL,
  action VARCHAR(50) NOT NULL,
  original_macros JSON NULL,
  new_macros JSON NULL,
  details JSON NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_meal_history_user (user_id),
  CONSTRAINT fk_meal_history_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS favorite_recipes (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NULL,
  recipe_id INT NULL,
  generated_recipe_id INT NULL,
  custom_recipe_data JSON NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_fav_recipes_user (user_id),
  CONSTRAINT fk_fr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_fr_recipe FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE,
  CONSTRAINT fk_fr_generated FOREIGN KEY (generated_recipe_id) REFERENCES generated_recipes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- -----------------------------------------------------------------------------
-- CMS (public website content)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cms_homepage_settings (
  id INT NOT NULL AUTO_INCREMENT,
  hero_title_en TEXT NULL,
  hero_title_ar TEXT NULL,
  hero_subtitle_en TEXT NULL,
  hero_subtitle_ar TEXT NULL,
  hero_description_en TEXT NULL,
  hero_description_ar TEXT NULL,
  hero_button_text_en TEXT NULL,
  hero_button_text_ar TEXT NULL,
  about_title_en TEXT NULL,
  about_title_ar TEXT NULL,
  about_text1_en TEXT NULL,
  about_text1_ar TEXT NULL,
  about_text2_en TEXT NULL,
  about_text2_ar TEXT NULL,
  about_text3_en TEXT NULL,
  about_text3_ar TEXT NULL,
  experience_years INT NULL,
  certified_label_en TEXT NULL,
  certified_label_ar TEXT NULL,
  cta_title_en TEXT NULL,
  cta_title_ar TEXT NULL,
  cta_subtitle_en TEXT NULL,
  cta_subtitle_ar TEXT NULL,
  cta_button_text_en TEXT NULL,
  cta_button_text_ar TEXT NULL,
  footer_text_en TEXT NULL,
  footer_text_ar TEXT NULL,
  contact_email VARCHAR(255) NULL,
  contact_phone VARCHAR(50) NULL,
  contact_whatsapp VARCHAR(50) NULL,
  facebook_link TEXT NULL,
  instagram_link TEXT NULL,
  tiktok_link TEXT NULL,
  youtube_link TEXT NULL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS cms_coach_info (
  id INT NOT NULL AUTO_INCREMENT,
  profile_image TEXT NULL,
  cover_image TEXT NULL,
  bio_en TEXT NULL,
  bio_ar TEXT NULL,
  experience_en TEXT NULL,
  experience_ar TEXT NULL,
  certificates JSON NULL DEFAULT (JSON_ARRAY()),
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS cms_subscriptions (
  id INT NOT NULL AUTO_INCREMENT,
  name_en VARCHAR(255) NULL,
  name_ar VARCHAR(255) NULL,
  price DECIMAL(12,2) NULL,
  discount DECIMAL(12,2) DEFAULT 0,
  duration_months INT NULL,
  description_en TEXT NULL,
  description_ar TEXT NULL,
  button_text_en VARCHAR(255) NULL,
  button_text_ar VARCHAR(255) NULL,
  badge_en VARCHAR(255) NULL,
  badge_ar VARCHAR(255) NULL,
  popular_label_en VARCHAR(255) NULL,
  popular_label_ar VARCHAR(255) NULL,
  color_theme VARCHAR(50) DEFAULT 'blue',
  display_order INT DEFAULT 0,
  is_visible BOOLEAN DEFAULT TRUE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS cms_services (
  id INT NOT NULL AUTO_INCREMENT,
  subscription_id INT NULL,
  title_en TEXT NULL,
  title_ar TEXT NULL,
  is_enabled BOOLEAN DEFAULT TRUE,
  display_order INT DEFAULT 0,
  PRIMARY KEY (id),
  CONSTRAINT fk_cms_services_subscription FOREIGN KEY (subscription_id) REFERENCES cms_subscriptions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS cms_transformations (
  id INT NOT NULL AUTO_INCREMENT,
  before_image TEXT NULL,
  after_image TEXT NULL,
  title_en TEXT NULL,
  title_ar TEXT NULL,
  description_en TEXT NULL,
  description_ar TEXT NULL,
  client_first_name VARCHAR(100) NULL,
  duration_weeks INT NULL,
  weight_metric VARCHAR(50) NULL,
  category VARCHAR(50) NULL,
  display_order INT DEFAULT 0,
  is_visible BOOLEAN DEFAULT TRUE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  gender VARCHAR(20) NULL,
  age INT NULL,
  weight_before DECIMAL(10,2) NULL,
  weight_after DECIMAL(10,2) NULL,
  body_fat_before DECIMAL(10,2) NULL,
  body_fat_after DECIMAL(10,2) NULL,
  coach_notes TEXT NULL,
  is_featured BOOLEAN DEFAULT FALSE,
  show_on_homepage BOOLEAN DEFAULT FALSE,
  status VARCHAR(20) DEFAULT 'published',
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS cms_testimonials (
  id INT NOT NULL AUTO_INCREMENT,
  client_name_en VARCHAR(255) NULL,
  client_name_ar VARCHAR(255) NULL,
  client_image TEXT NULL,
  rating INT DEFAULT 5,
  transformation_text_en TEXT NULL,
  transformation_text_ar TEXT NULL,
  review_en TEXT NULL,
  review_ar TEXT NULL,
  display_order INT DEFAULT 0,
  is_visible BOOLEAN DEFAULT TRUE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  country_en VARCHAR(100) NULL,
  country_ar VARCHAR(100) NULL,
  video_url TEXT NULL,
  is_featured BOOLEAN DEFAULT FALSE,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS cms_gallery (
  id INT NOT NULL AUTO_INCREMENT,
  file_path TEXT NULL,
  file_type VARCHAR(50) DEFAULT 'image',
  category VARCHAR(50) DEFAULT 'gym',
  display_order INT DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- `key` is a reserved word in MySQL: always quote it with backticks.
CREATE TABLE IF NOT EXISTS cms_settings (
  `key` VARCHAR(100) NOT NULL,
  value TEXT NULL,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =====================================================================
-- Coaching features (check-ins, messaging, training logs, payments,
-- habits, templates, intake, exercise library, web push)
-- =====================================================================

-- Weekly check-in submitted by the client and reviewed by the coach
CREATE TABLE IF NOT EXISTS check_ins (
  id INT NOT NULL AUTO_INCREMENT,
  client_id INT NOT NULL,
  coach_id INT NULL,
  week_start DATE NOT NULL,                      -- Monday of the check-in week
  weight DOUBLE NULL,
  body_fat DOUBLE NULL,
  waist DOUBLE NULL,
  hips DOUBLE NULL,
  chest DOUBLE NULL,
  arms DOUBLE NULL,
  thighs DOUBLE NULL,
  sleep_score TINYINT NULL,                      -- 1..5
  energy_score TINYINT NULL,
  hunger_score TINYINT NULL,
  stress_score TINYINT NULL,
  training_adherence TINYINT NULL,               -- 1..5
  diet_adherence TINYINT NULL,                   -- 1..5
  wins TEXT NULL,
  struggles TEXT NULL,
  notes TEXT NULL,
  status VARCHAR(20) DEFAULT 'submitted',        -- submitted | reviewed
  coach_feedback TEXT NULL,
  reviewed_at DATETIME NULL,
  ai_summary JSON NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_checkin_week (client_id, week_start),
  KEY idx_checkin_status (status),
  CONSTRAINT fk_checkin_client FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Private progress photos (served only through the API, never /uploads)
CREATE TABLE IF NOT EXISTS progress_photos (
  id INT NOT NULL AUTO_INCREMENT,
  client_id INT NOT NULL,
  check_in_id INT NULL,
  pose VARCHAR(10) NOT NULL DEFAULT 'front',     -- front | side | back
  file_path VARCHAR(500) NOT NULL,
  taken_at DATE NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_photos_client (client_id, taken_at),
  CONSTRAINT fk_photo_client FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_photo_checkin FOREIGN KEY (check_in_id) REFERENCES check_ins(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS body_measurements (
  id INT NOT NULL AUTO_INCREMENT,
  client_id INT NOT NULL,
  check_in_id INT NULL,
  measured_at DATE NOT NULL,
  weight DOUBLE NULL,
  body_fat DOUBLE NULL,
  waist DOUBLE NULL,
  hips DOUBLE NULL,
  chest DOUBLE NULL,
  arms DOUBLE NULL,
  thighs DOUBLE NULL,
  neck DOUBLE NULL,
  source VARCHAR(20) DEFAULT 'manual',           -- manual | checkin
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_measure_client (client_id, measured_at),
  CONSTRAINT fk_measure_client FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_measure_checkin FOREIGN KEY (check_in_id) REFERENCES check_ins(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One conversation per client with the coach
CREATE TABLE IF NOT EXISTS messages (
  id INT NOT NULL AUTO_INCREMENT,
  client_id INT NOT NULL,                        -- the conversation
  sender_id INT NOT NULL,
  sender_role VARCHAR(10) NOT NULL,              -- coach | client
  body TEXT NULL,
  attachment_type VARCHAR(10) NULL,              -- image | audio
  attachment_path VARCHAR(500) NULL,
  attachment_mime VARCHAR(100) NULL,
  duration_seconds INT NULL,
  read_at DATETIME NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_messages_thread (client_id, id),
  KEY idx_messages_unread (client_id, sender_role, read_at),
  CONSTRAINT fk_msg_client FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Weight x reps for every logged set
CREATE TABLE IF NOT EXISTS exercise_logs (
  id INT NOT NULL AUTO_INCREMENT,
  client_id INT NOT NULL,
  session_id INT NULL,                           -- workout_progress.id
  workout_plan_id INT NULL,
  exercise_id INT NULL,
  exercise_name VARCHAR(255) NOT NULL,
  set_number INT NOT NULL,
  weight_kg DOUBLE NOT NULL DEFAULT 0,
  reps INT NOT NULL,
  is_pr BOOLEAN DEFAULT FALSE,
  performed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_exlog_client_name (client_id, exercise_name),
  KEY idx_exlog_session (session_id),
  CONSTRAINT fk_exlog_client FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS promo_codes (
  id INT NOT NULL AUTO_INCREMENT,
  code VARCHAR(40) NOT NULL,
  discount_type VARCHAR(10) NOT NULL DEFAULT 'percent',   -- percent | fixed
  discount_value DECIMAL(12,2) NOT NULL,
  max_uses INT NULL,
  used_count INT DEFAULT 0,
  expires_at DATETIME NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_promo_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS payments (
  id INT NOT NULL AUTO_INCREMENT,
  client_id INT NOT NULL,
  plan_id INT NULL,                              -- cms_subscriptions.id
  plan_name VARCHAR(255) NULL,
  months INT NOT NULL DEFAULT 1,
  base_amount DECIMAL(12,2) NOT NULL,
  discount_amount DECIMAL(12,2) DEFAULT 0,
  amount DECIMAL(12,2) NOT NULL,
  currency VARCHAR(5) DEFAULT 'EGP',
  promo_code VARCHAR(40) NULL,
  method VARCHAR(20) NOT NULL,                   -- paymob | test | cash | instapay | wallet | bank
  status VARCHAR(20) DEFAULT 'pending',          -- pending | paid | failed | cancelled | refunded
  provider_ref VARCHAR(255) NULL,
  provider_order_id VARCHAR(255) NULL,
  invoice_number VARCHAR(40) NULL,
  subscription_id INT NULL,
  recorded_by INT NULL,
  notes TEXT NULL,
  paid_at DATETIME NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_invoice_number (invoice_number),
  KEY idx_payments_client (client_id),
  KEY idx_payments_order (provider_order_id),
  CONSTRAINT fk_payment_client FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Makes scheduled reminders idempotent (one row per reminder sent)
CREATE TABLE IF NOT EXISTS reminder_log (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  kind VARCHAR(40) NOT NULL,
  ref_key VARCHAR(80) NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_reminder (user_id, kind, ref_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS client_habits (
  id INT NOT NULL AUTO_INCREMENT,
  client_id INT NOT NULL,
  label_en VARCHAR(120) NOT NULL,
  label_ar VARCHAR(120) NOT NULL,
  icon VARCHAR(30) DEFAULT 'check',
  target VARCHAR(120) NULL,
  display_order INT DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_habits_client (client_id),
  CONSTRAINT fk_habit_client FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS habit_logs (
  id INT NOT NULL AUTO_INCREMENT,
  client_id INT NOT NULL,
  habit_id INT NOT NULL,
  log_date DATE NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_habit_day (habit_id, log_date),
  KEY idx_habitlog_client (client_id, log_date),
  CONSTRAINT fk_habitlog_habit FOREIGN KEY (habit_id) REFERENCES client_habits(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS plan_templates (
  id INT NOT NULL AUTO_INCREMENT,
  coach_id INT NOT NULL,
  type VARCHAR(10) NOT NULL,                     -- workout | diet
  name VARCHAR(160) NOT NULL,
  description TEXT NULL,
  payload JSON NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_templates_type (type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS client_intake (
  id INT NOT NULL AUTO_INCREMENT,
  client_id INT NOT NULL,
  data JSON NOT NULL,
  submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_intake_client (client_id),
  CONSTRAINT fk_intake_client FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS exercise_library (
  id INT NOT NULL AUTO_INCREMENT,
  name_en VARCHAR(160) NOT NULL,
  name_ar VARCHAR(160) NULL,
  muscle_group VARCHAR(40) NOT NULL,
  secondary_muscles VARCHAR(160) NULL,
  equipment VARCHAR(40) NULL,
  video_url VARCHAR(1000) NULL,
  cues_en TEXT NULL,
  cues_ar TEXT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_exercise_name (name_en)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  endpoint VARCHAR(700) NOT NULL,
  p256dh VARCHAR(255) NOT NULL,
  auth VARCHAR(255) NOT NULL,
  user_agent VARCHAR(255) NULL,
  lang VARCHAR(5) DEFAULT 'en',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_push_endpoint (endpoint(255)),
  KEY idx_push_user (user_id),
  CONSTRAINT fk_push_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
