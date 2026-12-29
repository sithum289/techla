require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const zlib = require('zlib');

const authRoutes = require('./routes/auth');
const orderRoutes = require('./routes/orders');
const productRoutes = require('./routes/products');
const settingsRoutes = require('./routes/settings');
const categoryRoutes = require('./routes/categories');
const reviewRoutes = require('./routes/reviews');
const marketingRoutes = require('./routes/marketing');
const whatsappRoutes = require('./routes/whatsapp');

const app = express();
const PORT = process.env.PORT || 5000;

// Trust cPanel / Apache / LiteSpeed reverse proxy for accurate client IP rate-limiting
app.set('trust proxy', 1);

// 1. HTTP Security Headers (XSS, Clickjacking, MIME-sniffing, HSTS protection)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// 2. Strict CORS Policy (Allow only official Techla domains & local dev)
const ALLOWED_ORIGINS = [
  'https://techla.lk',
  'https://www.techla.lk',
  'https://techlabackend.techla.lk',
  'https://www.techlabackend.techla.lk',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5000',
  'http://127.0.0.1:5000',
  'http://localhost:5173',
];

const corsMiddleware = cors({
  origin: (origin, callback) => {
    // Allow server-to-server / direct browser address bar requests (no Origin header)
    if (!origin || ALLOWED_ORIGINS.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('CORS policy: Origin not allowed'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-agent-secret'],
});

app.use((req, res, next) => {
  // Standalone token-protected HTML approval pages opened from email clients (Gmail/mobile WebView often send Origin: null)
  if (
    req.path.startsWith('/api/auth/2fa/secret-code/approve') ||
    req.path.startsWith('/api/auth/2fa/secret-code/deny')
  ) {
    return next();
  }
  return corsMiddleware(req, res, next);
});

// 3. Rate Limiters (Brute-Force & Spam Protection)
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests from this IP. Please try again later.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please wait 15 minutes and try again.' },
});

const orderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many order submissions. Please try again shortly.' },
});

app.use('/api', globalLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/google', authLimiter);
app.use('/api/auth/2fa/verify', authLimiter);
app.use('/api/auth/2fa/resend', authLimiter);
app.use('/api/auth/2fa/secret-code/request-unlock', authLimiter);
app.use('/api/auth/2fa/approver-email/request-otp', authLimiter);
app.use('/api/auth/2fa/approver-email/confirm', authLimiter);
app.use('/api/auth/change-password', authLimiter);
app.use('/api/orders', (req, res, next) => {
  if (req.method === 'POST') return orderLimiter(req, res, next);
  return next();
});
app.use('/api/reviews', (req, res, next) => {
  if (req.method === 'POST') return orderLimiter(req, res, next);
  return next();
});

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Built-in Zero-Dependency Gzip Compression for JSON responses > 1KB
app.use((req, res, next) => {
  const acceptEncoding = req.headers['accept-encoding'] || '';
  if (!acceptEncoding.includes('gzip')) return next();

  const originalJson = res.json.bind(res);
  res.json = (body) => {
    const jsonStr = JSON.stringify(body);
    if (Buffer.byteLength(jsonStr, 'utf8') < 1024) {
      return originalJson(body);
    }
    zlib.gzip(jsonStr, (err, compressed) => {
      if (err) return originalJson(body);
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Vary', 'Accept-Encoding');
      res.end(compressed);
    });
  };
  next();
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/products', productRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/marketing', marketingRoutes);
app.use('/api/whatsapp', whatsappRoutes);

app.get('/', (req, res) => {
  res.json({ message: 'Techla API is running...' });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
