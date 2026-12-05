const helmet = require('helmet');
const cors = require('cors');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

const parseList = (value) =>
  (value || '')
    .split(',')
    .map((item) => item.trim().replace(/\/$/, ''))
    .filter(Boolean);

const allowedOrigins = parseList(process.env.CORS_ORIGINS);
const isProduction = process.env.NODE_ENV === 'production';

exports.corsOptions = {
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    const normalized = origin.replace(/\/$/, '');
    if (allowedOrigins.includes(normalized)) return callback(null, true);
    if (!isProduction && allowedOrigins.length === 0) return callback(null, true);
    return callback(null, false);
  },
  credentials: true,
};

exports.allowedOrigins = allowedOrigins;

exports.corsMiddleware = cors(exports.corsOptions);

const windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;
const max = Number(process.env.RATE_LIMIT_MAX) || 1000;
const authMax = Number(process.env.AUTH_RATE_LIMIT_MAX) || 20;

const rateLimitResponse = (req, res) => {
  res.status(429).json({
    success: false,
    message: 'Too many requests. Please slow down and try again later.',
  });
};

exports.apiLimiter = rateLimit({
  windowMs,
  max,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: rateLimitResponse,
});

exports.authLimiter = rateLimit({
  windowMs,
  max: authMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const identifier = req.body?.phone || req.body?.email || 'anonymous';
    return `${ipKeyGenerator(req.ip)}:${String(identifier).toLowerCase()}`;
  },
  handler: rateLimitResponse,
});

exports.helmetMiddleware = helmet();
