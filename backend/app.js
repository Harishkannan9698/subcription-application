import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import activityRoutes from './routes/activityRoutes.js';
import adminActivityRoutes from './routes/adminActivityRoutes.js';
import adminInvoiceRoutes from './routes/adminInvoiceRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import authRoutes from './routes/authRoutes.js';
import churnRoutes from './routes/churnRoutes.js';
import emailRoutes from './routes/emailRoutes.js';
import healthRoutes from './routes/healthRoutes.js';
import invoiceRoutes from './routes/invoiceRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import retentionRoutes from './routes/retentionRoutes.js';
import searchRoutes from './routes/searchRoutes.js';
import stripeWebhookRoutes from './routes/stripeWebhookRoutes.js';
import subscriptionRoutes from './routes/subscriptionRoutes.js';
import { apiRateLimiter } from './middleware/rateLimitMiddleware.js';
import { requestIdMiddleware } from './middleware/requestIdMiddleware.js';
import { notFoundMiddleware } from './middleware/notFoundMiddleware.js';
import { errorMiddleware } from './middleware/errorMiddleware.js';

const app = express();

// Required on Render/Vercel reverse proxies so rate limiters and HTTPS headers see client IP accurately.
app.set('trust proxy', 1);

// Security: hide Express version header so attackers get less server fingerprint info.
app.disable('x-powered-by');

// Observability: attach safe correlation ID to every request and response.
app.use(requestIdMiddleware);

// Security: set protective HTTP headers (X-Content-Type-Options, HSTS, etc.).
app.use(helmet());

// Security: allow cross-origin requests only from explicitly configured frontend origins.
const allowedOrigins = env.frontendOrigins;
app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser requests without an Origin header (e.g., health probes, Stripe webhooks, curl).
      if (!origin || allowedOrigins.includes(origin.replace(/\/$/, ''))) {
        return callback(null, true);
      }

      const corsError = new Error(`Origin ${origin} is not allowed by CORS policy.`);
      corsError.statusCode = 403;
      corsError.code = 'CORS_ORIGIN_DENIED';
      return callback(corsError);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// HTTP request logging (concise colored logs in development, standard format in production).
app.use(morgan(env.isProduction ? 'combined' : 'dev'));

// IMPORTANT: Mount Stripe webhook routes with express.raw BEFORE express.json()
// so Stripe signature verification receives the unmodified raw Buffer body.
// Both /api/webhooks/stripe (Steps 4-9) and /api/stripe/webhook (production alias) are supported.
app.use(
  ['/api/webhooks/stripe', '/api/stripe/webhook'],
  express.raw({ type: 'application/json' }),
  stripeWebhookRoutes
);

// Security: cap JSON and URL-encoded body sizes to reduce denial-of-service risk.
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// Rate limit standard API traffic (webhooks mounted above are excluded).
app.use('/api', apiRateLimiter);

// API routes
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin/invoices', adminInvoiceRoutes);
app.use('/api/admin/search', searchRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/admin/activity', adminActivityRoutes);
app.use('/api/admin/churn', churnRoutes);
app.use('/api/admin/retention', retentionRoutes);
app.use('/api/admin/emails', emailRoutes);
app.use('/api/admin/analytics', analyticsRoutes);
app.use('/api/admin/reports', reportRoutes);

// 404 handler for unknown routes, followed by centralized error handler
app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
