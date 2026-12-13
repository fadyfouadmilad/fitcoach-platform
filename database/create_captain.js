/**
 * Create (or reset the password of) the coach / captain account.
 *
 *   npm run db:create-captain
 */
const bcrypt = require('bcryptjs');
const pool = require('../backend/config/database');

const createCaptain = async () => {
  try {
    const email = process.env.CAPTAIN_EMAIL || 'captain@fitness.com';
    const username = 'captain';
    const first = 'Ahmed';
    const last = 'Hashem';
    const name = `${first} ${last}`;
    const plain = 'captain123';
    const hash = await bcrypt.hash(plain, 10);

    const res = await pool.query(
      `INSERT INTO users (name, email, username, password_hash, first_name, last_name, user_type, role, assignment_status, email_verified, account_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'coach', 'active', true, 'active') AS new
       ON DUPLICATE KEY UPDATE
         id = LAST_INSERT_ID(users.id),
         password_hash = new.password_hash,
         username = new.username,
         name = COALESCE(users.name, new.name),
         first_name = COALESCE(users.first_name, new.first_name),
         last_name = COALESCE(users.last_name, new.last_name)
       RETURNING id, email`,
      [name, email, username, hash, first, last, 'coach']
    );

    console.log('✅ Captain account created/updated:');
    console.log('   Email:', res.rows[0].email);
    console.log('   Password: captain123');
    await pool.end();
  } catch (err) {
    console.error('Failed to create captain user:', err.message || err);
    process.exit(1);
  }
};

createCaptain();
