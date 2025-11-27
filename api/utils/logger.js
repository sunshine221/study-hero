const winston = require('winston')
const fs = require('fs')
const path = require('path')
const DailyRotateFile = require('winston-daily-rotate-file')

const level = process.env.LOG_LEVEL || 'info'

const jsonFormat = winston.format.combine(
  winston.format.timestamp({ format: () => new Date().toISOString() }),
  winston.format.errors({ stack: true }),
  winston.format.json()
)

const logDir = path.resolve(process.cwd(), 'logs')
if (!fs.existsSync(logDir)) { try { fs.mkdirSync(logDir, { recursive: true }) } catch (_) {} }

const rotateTransport = new DailyRotateFile({
  filename: 'logs/app-%DATE%.log',
  datePattern: 'YYYY-MM-DD',
  zippedArchive: true,
  maxSize: '20m',
  maxFiles: '14d',
  level
})

const consoleTransport = new winston.transports.Console({
  level,
  format: winston.format.combine(
    winston.format.timestamp({ format: () => new Date().toISOString() }),
    winston.format.json()
  )
})

const logger = winston.createLogger({
  level,
  defaultMeta: { service: 'study-hero-backend' },
  format: jsonFormat,
  transports: [rotateTransport, consoleTransport]
})

const maskSensitive = (input) => {
  if (!input || typeof input !== 'object') return input
  const masked = Array.isArray(input) ? [] : {}
  const keys = Object.keys(input)
  const blacklist = new Set([
    'password',
    'passwd',
    'secret',
    'token',
    'access_token',
    'authorization',
    'apiKey',
    'apikey',
    'key',
    'jwt'
  ])
  for (const k of keys) {
    const v = input[k]
    if (blacklist.has(String(k).toLowerCase())) {
      masked[k] = '***'
    } else if (v && typeof v === 'object') {
      masked[k] = maskSensitive(v)
    } else {
      masked[k] = v
    }
  }
  return masked
}

module.exports = { logger, maskSensitive }
