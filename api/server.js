const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { logger } = require('./utils/logger');
const requestLogger = require('./middleware/requestLogger');
const compression = require('compression');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const quizRoutes = require('./routes/quiz');
const userRoutes = require('./routes/user');

const app = express();
const PORT = process.env.PORT || 3000;
let isReady = false;
let activeRequests = 0;
let server;
let shuttingDown = false;

app.use(helmet());
app.use(compression());
app.use((req, res, next) => {
  const prod = process.env.NODE_ENV === 'production'
  if (prod && !isReady && req.path !== '/health') {
    res.status(503).json({ error: '服务未就绪' });
    return;
  }
  next();
});
app.use((req, res, next) => {
  activeRequests++;
  res.on('finish', () => { activeRequests = Math.max(0, activeRequests - 1); });
  next();
});
app.use(requestLogger());
app.use(cors({
  origin: (origin, callback) => {
    if (process.env.NODE_ENV === 'production') {
      const allow = ['https://servicewechat.com']
      if (!origin || allow.includes(origin)) return callback(null, true)
      return callback(null, true)
    }
    return callback(null, true)
  },
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/api/auth', authRoutes);
app.use('/api/quiz', quizRoutes);
app.use('/api/user', userRoutes);

app.get('/health', (req, res) => {
  const mem = process.memoryUsage();
  res.json({
    status: 'ok',
    ready: !!isReady,
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    memory: { rss: mem.rss, heapUsed: mem.heapUsed }
  });
});

app.use((err, req, res, next) => {
  const requestId = req.requestId || '';
  logger.error({ event: 'unhandled_error', requestId, message: err && err.message, stack: err && err.stack });
  res.status(500).json({
    error: '服务器内部错误',
    message: process.env.NODE_ENV === 'development' ? err.message : '请稍后重试'
  });
});

app.use((req, res) => {
  res.status(404).json({ error: '接口不存在' });
});

const initialize = async () => {
  try {
    const { supabaseAdmin } = require('./config/supabase');
    if (!process.env.JWT_SECRET) {
      logger.warn({ event: 'startup_check', result: 'missing_jwt_secret' });
      throw new Error('JWT_SECRET 未配置');
    }
    if (!supabaseAdmin) {
      logger.warn({ event: 'startup_check', result: 'supabase_not_initialized' });
      throw new Error('Supabase 未初始化');
    }
    const { error } = await supabaseAdmin
      .from('users')
      .select('*', { count: 'exact', head: true });
    if (error) {
      logger.error({ event: 'startup_check', result: 'supabase_probe_failed', details: error.message || String(error) });
      throw new Error('Supabase 连接失败');
    }
    isReady = true;
    logger.info({ event: 'service_ready', port: PORT });
  } catch (e) {
    logger.error({ event: 'service_init_failed', message: e && e.message });
  }
};

const startServer = () => {
  app.locals.logger = logger;
  server = app.listen(PORT, () => {
    logger.info({ event: 'service_start', port: PORT });
  });
  initialize();
  const maxMb = parseInt(process.env.MEMORY_MAX_MB || '512', 10);
  setInterval(() => {
    const mem = process.memoryUsage();
    const usedMb = Math.round((mem.heapUsed || 0) / 1024 / 1024);
    if (usedMb > maxMb) {
      logger.warn({ event: 'memory_threshold_exceeded', heapUsedMb: usedMb, thresholdMb: maxMb });
    }
  }, 30000);
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.warn({ event: 'shutdown_start', signal });
    try {
      server.close();
    } catch (_) {}
    const start = Date.now();
    const timeoutMs = 3000;
    const wait = () => new Promise((resolve) => {
      const check = () => {
        if (activeRequests === 0) return resolve();
        if (Date.now() - start > timeoutMs) return resolve();
        setTimeout(check, 50);
      };
      check();
    });
    await wait();
    const exceeded = Date.now() - start > timeoutMs;
    try {
      const { supabase, supabaseAdmin } = require('./config/supabase');
      if (supabase) {}
      if (supabaseAdmin) {}
    } catch (_) {}
    logger.warn({ event: 'shutdown_complete', forced: exceeded });
    process.exit(exceeded ? 1 : 0);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('uncaughtException', (err) => {
    logger.error({ event: 'uncaught_exception', message: err && err.message, stack: err && err.stack });
  });
  process.on('unhandledRejection', (reason) => {
    logger.error({ event: 'unhandled_rejection', message: String(reason) });
  });
};

if (require.main === module) {
  startServer();
}

module.exports = app;
