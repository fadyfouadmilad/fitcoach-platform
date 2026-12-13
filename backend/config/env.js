// Centralized environment flags
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const NODE_ENV = process.env.NODE_ENV || 'development';
const IS_DEVELOPMENT = NODE_ENV === 'development';
const IS_PRODUCTION = NODE_ENV === 'production';

module.exports = {
  NODE_ENV,
  IS_DEVELOPMENT,
  IS_PRODUCTION
};
