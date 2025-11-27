const crypto = require('crypto')
const { logger, maskSensitive } = require('../utils/logger')

module.exports = () => (req, res, next) => {
  const requestId = crypto.randomUUID()
  req.requestId = requestId
  res.setHeader('X-Request-Id', requestId)
  const start = Date.now()
  const ts = new Date().toISOString()
  const body = maskSensitive(req.body || {})
  logger.info({
    event: 'request_received',
    requestId,
    timestamp: ts,
    method: req.method,
    path: req.originalUrl || req.url,
    query: req.query || {},
    body
  })
  res.on('finish', () => {
    const durationMs = Date.now() - start
    const statusCode = res.statusCode
    const errorCode = res.locals && res.locals.errorCode ? res.locals.errorCode : undefined
    logger.info({
      event: 'request_completed',
      requestId,
      method: req.method,
      path: req.originalUrl || req.url,
      statusCode,
      errorCode,
      durationMs
    })
  })
  next()
}
