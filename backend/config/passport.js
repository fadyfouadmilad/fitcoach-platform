const passport = require('passport');
// Reuse existing google strategy setup
require('./passport-google')(passport);
module.exports = passport;
