const http = require('http');
const express = require('express');
const path = require('path');
const dotenv = require('dotenv');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const { mongoSanitize, csrfProtect } = require('./middleware/securityMiddleware');
const { resolveTenant } = require('./middleware/tenantMiddleware');
const initSocket = require('./sockets');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const cacheService = require('./services/cacheService');
const jobQueue = require('./services/jobQueue');
const { buildOpenApiSpec, swaggerHtml } = require('./docs/openapi');

dotenv.config();

const app = express();
const httpServer = http.createServer(app);

// Build strict CORS allowlist (never '*' with credentials)
const configuredOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, '').toLowerCase())
  .filter(Boolean);

const defaultDevOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174'
];

const allowedOrigins = Array.from(new Set([...configuredOrigins, ...defaultDevOrigins]));

const io = initSocket(httpServer, allowedOrigins);
app.set('io', io);

// Trust proxy behind Vercel/Render/NGINX load balancers
app.set('trust proxy', 1);

// Security HTTP headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);

// Strict CORS with credentials for HttpOnly cookies
app.use(
  cors({
    origin: (origin, callback) => {
      const cleanOrigin = origin ? origin.trim().replace(/\/$/, '').toLowerCase() : '';
      if (!cleanOrigin || allowedOrigins.includes(cleanOrigin) || process.env.NODE_ENV !== 'production') {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Requested-With']
  })
);

// Cookie parser & body parser with rawBody capture for gateway webhooks
app.use(cookieParser());
app.use(
  express.json({
    limit: '10mb',
    verify: (req, res, buf) => {
      req.rawBody = buf.toString('utf8');
    }
  })
);
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Express 5-safe NoSQL key sanitization & CSRF protection for cookie auth
app.use(mongoSanitize);
app.use(csrfProtect);
app.use(resolveTenant);

// HTTP logging
if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again after 15 minutes'
  }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts, please wait 15 minutes'
  }
});

if (process.env.NODE_ENV !== 'test') {
  app.use('/api', apiLimiter);
  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/register', authLimiter);
}

// Static uploads folder
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Health check endpoint & OpenAPI documentation
app.get('/api/health', (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    status: dbReady ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    service: 'ASIA CAFE API v2.0',
    currency: 'PKR',
    dbState: mongoose.connection.readyState,
    dbConnected: dbReady,
    uptime: process.uptime(),
    cache: cacheService.stats(),
    jobQueue: jobQueue.getSummary()
  });
});

app.get('/api/docs.json', (req, res) => {
  res.json(buildOpenApiSpec());
});

app.get('/api/docs', (req, res) => {
  res.setHeader('Content-Type', 'text/html');
  res.send(swaggerHtml);
});

// Mount All Enterprise API Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/categories', require('./routes/categoryRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/reviews', require('./routes/reviewRoutes'));
app.use('/api/coupons', require('./routes/couponRoutes'));
app.use('/api/settings', require('./routes/settingRoutes'));
app.use('/api/upload', require('./routes/uploadRoutes'));
app.use('/api/payments', require('./routes/paymentRoutes'));
app.use('/api/reservations', require('./routes/reservationRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/inventory', require('./routes/inventoryRoutes'));
app.use('/api/staff', require('./routes/staffRoutes'));
app.use('/api/engagement', require('./routes/engagementRoutes'));
app.use('/api/audit-logs', require('./routes/auditRoutes'));
app.use('/api/suppliers', require('./routes/supplierRoutes'));
app.use('/api/expenses', require('./routes/expenseRoutes'));
app.use('/api/tenants', require('./routes/tenantRoutes'));
app.use('/api/pos', require('./routes/posRoutes'));
app.use('/api/crm', require('./routes/crmRoutes'));
app.use('/api', require('./routes/aiMealRoutes'));
app.use('/api/hr', require('./routes/hrRoutes'));
app.use('/api/branches', require('./routes/branchRoutes'));
app.use('/api/ops', require('./routes/operationsRoutes'));

// 404 & Central Error Handler
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `🚀 ASIA CAFE Server (Express 5 + Socket.IO) listening on 0.0.0.0:${PORT} in ${process.env.NODE_ENV || 'development'} mode`
    );
  });

  (async () => {
    const conn = await connectDB();
    if (conn && process.env.SKIP_AUTO_SEED !== 'true') {
      try {
        const { ensureCatalogSeeded } = require('./seeder');
        const seedResult = await ensureCatalogSeeded();
        if (seedResult.seeded) {
          console.log(
            `✅ Auto-seeded catalog (${seedResult.categoriesCount} categories, ${seedResult.productsCount} products)`
          );
        }
      } catch (err) {
        console.error('Catalog startup seed check warning:', err.message);
      }
    }
  })();

  const gracefulShutdown = async (signal) => {
    console.log(`\n${signal} received. Closing HTTP server & MongoDB connection...`);
    httpServer.close(async () => {
      try {
        await mongoose.connection.close(false);
        console.log('✅ Graceful shutdown complete.');
        process.exit(0);
      } catch (err) {
        console.error('Shutdown error:', err.message);
        process.exit(1);
      }
    });
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('unhandledRejection', (err) => {
    console.error(`Unhandled Rejection Error: ${err?.message || err}`);
  });
  process.on('uncaughtException', (err) => {
    console.error(`Uncaught Exception: ${err?.message || err}`);
  });
}

module.exports = app;
module.exports.app = app;
module.exports.httpServer = httpServer;
module.exports.io = io;
