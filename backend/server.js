const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const helmet = require('helmet');
const expressSanitizer = require('express-sanitizer');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const passport = require('passport');
const fs = require('fs');

// Centralized env flags
const { NODE_ENV, IS_DEVELOPMENT, IS_PRODUCTION } = require('./config/env');

// Environment mode
if (IS_DEVELOPMENT) {
  console.log('[DEV] Running in development mode');
} else if (IS_PRODUCTION) {
  console.log('[PROD] Running in production mode');
}

// Import routes
const authRoutes = require('./routes/auth-api');
const coachRoutes = require('./routes/coach');
const clientRoutes = require('./routes/clients');
const debugRoutes = require('./routes/debug');
const aiRoutes = require('./routes/ai');
const mealReplacementRoutes = require('./routes/meal-replacement');
const cmsRoutes = require('./routes/cms');

// Import REST v1 routes for mobile and unified compatibility
const authV1 = require('./routes/auth');
const workoutsV1 = require('./routes/workouts');
const dietsV1 = require('./routes/diets');
const videosV1 = require('./routes/videos');
const subscriptionsV1 = require('./routes/subscriptions');
const notificationsV1 = require('./routes/notifications');
const progressV1 = require('./routes/progress');

// Initialize app
const app = express();

// Security middleware - Enhanced with proper CSP for CDN assets
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "https://cdnjs.cloudflare.com"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
      imgSrc: ["'self'", "data:", "https:", "blob:"],
      connectSrc: ["'self'", "https://api.brevo.com", "https://graph.facebook.com"],
      frameAncestors: ["'none'"],
      mediaSrc: ["'self'", "blob:", "https:"],
      frameSrc: ["https://www.youtube.com", "https://www.youtube-nocookie.com", "https://player.vimeo.com"],
      workerSrc: ["'self'"],
      objectSrc: ["'none'"]
    }
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  },
  noSniff: true,
  xssFilter: true,
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  crossOriginEmbedderPolicy: false
}));

// Global rate limiting
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  message: { success: false, message: 'Too many requests, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(globalLimiter);

// CORS configuration - Allow all origins including ngrok
app.use(cors({
  origin: (origin, callback) => {
    // Allow all origins: localhost, LAN IP, ngrok URLs, etc.
    callback(null, true);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'HEAD'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  maxAge: 86400
}));

// Body parsing middleware
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ limit: '10mb', extended: true }));

// Cookie parsing
app.use(cookieParser());

// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET || 'fitness-coaching-secret-key',
  resave: false,
  saveUninitialized: false,
    cookie: {
    secure: IS_PRODUCTION,
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

// Initialize Passport for OAuth (Google + Facebook)
require('./config/passport-google')(passport);
require('./config/passport-facebook')(passport);
app.use(passport.initialize());
app.use(passport.session());

// Input sanitization
app.use(expressSanitizer());

// Trust proxy for rate limiting (important for production)
app.set('trust proxy', 1);

// Request processing & Global Response Localization Middleware
const { translateMessage } = require('./utils/response');
app.use((req, res, next) => {
  const originalJson = res.json;
  res.json = function (body) {
    if (body && typeof body === 'object' && typeof body.message === 'string') {
      body.message = translateMessage(res, body.message);
    }
    return originalJson.call(this, body);
  };
  next();
});

// ============ API ROUTES (registered early to avoid static shadowing) ============
// Authentication API
app.use('/api/auth', authRoutes);

// Google OAuth routes (non-API endpoints)
const googleAuth = require('./routes/google-auth');
app.use('/', googleAuth);
// Facebook OAuth routes
const facebookAuth = require('./routes/facebook-auth');
app.use('/', facebookAuth);

// Coach API Routes (role-based)
app.use('/api/coach', coachRoutes);


// Client API Routes (client dashboard access to own data)
app.use('/api/clients', clientRoutes);

// Meal Replacement Engine routes
app.use('/api/meal-replacement', mealReplacementRoutes);

// AI API Routes (Gemini AI for recipes and advice)
app.use('/api/ai', aiRoutes);
app.use('/api/ai', require('./routes/ai-tools'));

// Coaching features
app.use('/api/checkins', require('./routes/checkins'));
app.use('/api/messages', require('./routes/messages'));
app.use('/api/training', require('./routes/training'));
app.use('/api/habits', require('./routes/habits'));
app.use('/api/templates', require('./routes/templates'));
app.use('/api/intake', require('./routes/intake'));
app.use('/api/exercises', require('./routes/exercises'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/push', require('./routes/push'));
app.use('/api/insights', require('./routes/insights'));

// Website Content Management System (CMS) Routes
app.use('/api/cms', cmsRoutes);

// ============ REST v1 MOBILE-READY APIS ============
app.use('/api/v1/auth', authV1);
app.use('/api/v1/workouts', workoutsV1);
app.use('/api/v1/diets', dietsV1);
app.use('/api/v1/videos', videosV1);
app.use('/api/v1/subscriptions', subscriptionsV1);
app.use('/api/v1/notifications', notificationsV1);
app.use('/api/v1/progress', progressV1);
app.use('/api/v1/clients', progressV1); // Route clients queries to progress/profile controller

// Debug routes - only enabled in development
if (IS_DEVELOPMENT) {
  app.use('/api/debug', debugRoutes);
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'API running', timestamp: new Date() });
});

// ============ STATIC FILES FIRST (BEFORE ALL ROUTES) ============
// SINGLE SOURCE OF TRUTH: All HTML, CSS, JS, and frontend assets are served from
// the /frontend directory ONLY. The /backend/templates/ folder (if it exists) is
// deprecated and ignored via .gitignore. Do NOT maintain duplicate copies of HTML files.
// 
// Server Architecture:
//   /frontend           → REAL frontend files (source of truth)
//   /backend/templates  → IGNORED (deprecated, do not use)
// 
// All requests for frontend content (pages, CSS, JS, images, components) are served
// from the /frontend directory via:
//   - express.static() for static files
//   - sendFile() for HTML pages with clean URLs (/register, /login, etc.)
//
// Serve ALL frontend static files with proper MIME types
app.use(express.static(path.join(__dirname, '..', 'dist'), {
  dotfiles: 'deny',
  index: false,  // Don't serve index.html as fallback
  setHeaders: (res, filePath) => {
    // CSS files
    if (filePath.endsWith('.css')) {
      res.set('Content-Type', 'text/css; charset=UTF-8');
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
    }
    // JavaScript files
    else if (filePath.endsWith('.js')) {
      res.set('Content-Type', 'application/javascript; charset=UTF-8');
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
    }
    // HTML files
    else if (filePath.endsWith('.html')) {
      res.set('Content-Type', 'text/html; charset=UTF-8');
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
    }
    // Images
    else if (filePath.match(/\.(png|jpe?g|gif|webp|svg|ico)$/i)) {
      const ext = filePath.split('.').pop().toLowerCase();
      const mimeTypes = {
        'png': 'image/png',
        'jpg': 'image/jpeg',
        'jpeg': 'image/jpeg',
        'gif': 'image/gif',
        'webp': 'image/webp',
        'svg': 'image/svg+xml',
        'ico': 'image/x-icon'
      };
      res.set('Content-Type', mimeTypes[ext] || 'image/png');
      res.set('Cache-Control', 'public, max-age=31536000'); // 1 year
    }
    // Fonts
    else if (filePath.match(/\.(woff2?|ttf|eot|otf)$/i)) {
      const ext = filePath.split('.').pop().toLowerCase();
      const mimeTypes = {
        'woff': 'font/woff',
        'woff2': 'font/woff2',
        'ttf': 'font/ttf',
        'eot': 'application/vnd.ms-fontobject',
        'otf': 'font/otf'
      };
      res.set('Content-Type', mimeTypes[ext] || 'application/octet-stream');
      res.set('Cache-Control', 'public, max-age=31536000'); // 1 year
      res.set('Access-Control-Allow-Origin', '*');
    }
    // JSON
    else if (filePath.endsWith('.json')) {
      res.set('Content-Type', 'application/json; charset=UTF-8');
      res.set('Cache-Control', 'no-cache');
    }
    // PDF
    else if (filePath.endsWith('.pdf')) {
      res.set('Content-Type', 'application/pdf');
      res.set('Cache-Control', 'public, max-age=3600');
    }
    // Default for other files
    else {
      res.set('Cache-Control', 'public, max-age=3600');
    }
  }
}));

// Also expose the same frontend folder under /static to support
// clients expecting Flask-style `/static/...` URLs. This is mounted
// before API routes so it cannot be overridden by application routes.
app.use('/static', express.static(path.join(__dirname, '..', 'frontend'), {
  dotfiles: 'deny',
  index: false,
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.css')) {
      res.set('Content-Type', 'text/css; charset=UTF-8');
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    } else if (filePath.endsWith('.js')) {
      res.set('Content-Type', 'application/javascript; charset=UTF-8');
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    } else if (filePath.match(/\.(png|jpe?g|gif|webp|svg|ico)$/i)) {
      const ext = filePath.split('.').pop().toLowerCase();
      const mimeTypes = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon' };
      res.set('Content-Type', mimeTypes[ext] || 'application/octet-stream');
      res.set('Cache-Control', 'public, max-age=31536000');
    } else {
      res.set('Cache-Control', 'public, max-age=3600');
    }
  }
}));

// Serve uploaded files (videos, assets)
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// NOTE: API routes are registered earlier (above) to avoid static file shadowing.

// ============ STATIC FILES (FRONTEND) ============
// Serve all frontend files from /frontend directory
// No server-side rendering or templates

// ============ SPA WILDCARD ROUTING ============
// Serve built React SPA index.html for all page views
app.get('*', (req, res, next) => {
  // Skip API, OAuth, and upload endpoints
  if (req.path.startsWith('/api') || req.path.startsWith('/auth') || req.path.startsWith('/uploads')) {
    return next();
  }
  // Skip static assets so the 404 handler catches them
  const staticAssetPattern = /\.(js|css|png|jpg|jpeg|gif|webp|svg|ico|woff|woff2|ttf|eot|otf|json|pdf|mp4|webm|mp3)$/i;
  if (staticAssetPattern.test(req.path)) {
    return next();
  }
  // Serve the compiled SPA index.html
  res.sendFile(path.join(__dirname, '..', 'dist', 'index.html'));
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'Server is running', timestamp: new Date() });
});

// Single short link to open the app (redirects to register page)
app.get('/open', (req, res) => {
  return res.redirect('/register');
});

// List coach images (reads frontend/images/captain)
app.get('/api/coach/images', (req, res) => {
  const imagesDir = path.join(__dirname, '..', 'frontend', 'images', 'captain');
  fs.readdir(imagesDir, (err, files) => {
    if (err) {
      console.error('Error reading images directory:', err);
      return res.status(500).json({ success: false, message: 'Unable to read images directory' });
    }

    const images = files
      .filter(f => /\.(jpe?g|png|webp|gif)$/i.test(f))
      .sort()
      .map(f => `${req.protocol}://${req.get('host')}/images/captain/${encodeURIComponent(f)}`);

    res.json({ success: true, images });
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  const timestamp = new Date().toISOString();
  console.error(`[${timestamp}] Error:`, {
    message: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });

  // Don't leak error details in production
  const isDevelopment = IS_DEVELOPMENT;

  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
    ...(isDevelopment && { error: err.stack }),
    timestamp: new Date().toISOString()
  });
});

// 404 handler for routes not found
app.use((req, res) => {
  // If it's an API request, return JSON
  if (req.path.startsWith('/api')) {
    return res.status(404).json({
      success: false,
      message: 'API route not found',
      path: req.originalUrl,
      method: req.method
    });
  }
  
  // Check if it's a static asset request (should have been served by express.static)
  const staticAssetPattern = /\.(js|css|png|jpg|jpeg|gif|webp|svg|ico|woff|woff2|ttf|eot|otf|json|pdf|mp4|webm|mp3)$/i;
  if (staticAssetPattern.test(req.path)) {
    return res.status(404).json({
      success: false,
      message: 'Static asset not found',
      path: req.originalUrl
    });
  }
  
  // For all other requests, return 404 (no SPA fallback)
  res.status(404).json({
    success: false,
    message: 'Page not found',
    path: req.originalUrl,
    availableRoutes: {
      pages: ['/', '/register', '/auth', '/login', '/client-dashboard', '/coach-dashboard'],
      redirects: ['Accessing /register.html → /register', 'Accessing /auth.html → /auth', 'etc.']
    }
  });
});

// Start server and log LAN IP for easy phone access
const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || '0.0.0.0'; // Bind to all interfaces for LAN/ngrok access
const server = app.listen(PORT, HOST, () => {
  require('./services/reminderService').start();
  // find a non-internal IPv4 address
  const os = require('os');
  const nets = os.networkInterfaces();
  let lanIp = 'localhost';
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        lanIp = net.address;
        break;
      }
    }
    if (lanIp !== 'localhost') break;
  }

  console.log(`[SERVER] Running on http://localhost:${PORT}`);
});
