/**
 * Initialise the MySQL database.
 *
 *   npm run db:init
 *
 * 1. Creates the database (DB_NAME) if it does not exist
 * 2. Applies database/schema.sql (idempotent)
 * 3. Adds the circular subscription <-> plan foreign keys
 * 4. Seeds the sample account and default CMS website content
 *
 * The nutrition database (foods / recipes) is seeded separately:
 *   npm run db:seed-nutrition
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: path.join(__dirname, '..', 'backend', '.env') });

const DB_NAME = process.env.DB_NAME || 'fitness_coaching_db';

const DB_HOST = process.env.DB_HOST || 'localhost';
const connectionOptions = {
  host: DB_HOST,
  // see backend/config/database.js for why this is needed
  allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL
    ? process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true'
    : ['localhost', '127.0.0.1', '::1'].includes(DB_HOST),
  ...(process.env.DB_SSL === 'true' ? { ssl: { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' } } : {}),
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  charset: 'utf8mb4',
  multipleStatements: true
};

const addForeignKeyIfMissing = async (conn, table, constraint, ddl) => {
  const [rows] = await conn.query(
    `SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
     WHERE CONSTRAINT_SCHEMA = ? AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?`,
    [DB_NAME, table, constraint]
  );
  if (rows.length === 0) {
    await conn.query(`ALTER TABLE \`${table}\` ADD CONSTRAINT \`${constraint}\` ${ddl}`);
  }
};

// Upgrades databases created before a column was added to schema.sql
// (CREATE TABLE IF NOT EXISTS never alters an existing table).
const addColumnIfMissing = async (conn, table, column, ddl) => {
  const [rows] = await conn.query(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [DB_NAME, table, column]
  );
  if (rows.length === 0) {
    await conn.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${ddl}`);
  }
};

const initDb = async () => {
  let conn;
  try {
    if (!/^[A-Za-z0-9_]+$/.test(DB_NAME)) {
      throw new Error(`Invalid DB_NAME "${DB_NAME}" (letters, digits and _ only)`);
    }

    conn = await mysql.createConnection(connectionOptions);
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`
    );
    await conn.query(`USE \`${DB_NAME}\``);
    console.log(`✅ Database "${DB_NAME}" ready`);

    const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    await conn.query(schema);
    console.log('✅ Schema applied');

    await addForeignKeyIfMissing(conn, 'subscriptions', 'fk_subscriptions_workout_plan',
      'FOREIGN KEY (workout_plan_id) REFERENCES workout_plans(id) ON DELETE SET NULL');
    await addForeignKeyIfMissing(conn, 'subscriptions', 'fk_subscriptions_diet_plan',
      'FOREIGN KEY (diet_plan_id) REFERENCES diet_plans(id) ON DELETE SET NULL');
    console.log('✅ Foreign keys verified');

    await addColumnIfMissing(conn, 'client_recipes', 'calories', 'INT NULL AFTER fats');
    await addColumnIfMissing(conn, 'client_recipes', 'meal_type', 'VARCHAR(20) NULL AFTER calories');
    await addColumnIfMissing(conn, 'client_recipes', 'source', 'VARCHAR(20) NULL AFTER meal_type');
    await addColumnIfMissing(conn, 'client_recipes', 'details', 'JSON NULL AFTER source');
    await addColumnIfMissing(conn, 'push_subscriptions', 'lang', "VARCHAR(5) DEFAULT 'en' AFTER user_agent");
    await addColumnIfMissing(conn, 'notifications', 'link_url', 'VARCHAR(500) NULL AFTER message_ar');
    console.log('✅ Columns verified');

    // Sample account (client). Coach account: npm run db:create-captain
    const sampleEmail = 'ahmed@fitness-coach.com';
    const hashedPassword = await bcrypt.hash('SecurePassword123!', 10);
    await conn.query(
      `INSERT IGNORE INTO users (email, username, password_hash, first_name, last_name, user_type)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [sampleEmail, 'Ahmed_Eishi', hashedPassword, 'Ahmed', 'Eishi', 'client']
    );
    console.log('✅ Sample account ensured (as client)');
    console.log('📧 Sample Email: ahmed@fitness-coach.com');
    console.log('🔐 Sample Password: SecurePassword123!');

    await conn.end();
    conn = null;

    // Seed CMS website content through the app's own DB layer.
    const pool = require('../backend/config/database');
    const { runCmsMigrations } = require('../backend/config/cms-init');
    await runCmsMigrations(pool);
    await require('./coaching_seed').seedCoaching(pool);
    await pool.end();

    console.log('✅ Database initialization complete!');
  } catch (error) {
    console.error('❌ Database initialization failed:', error.message || error);
    if (conn) await conn.end().catch(() => {});
    process.exit(1);
  }
};

initDb();
