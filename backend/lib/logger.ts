type LogLevel = 'info' | 'warn' | 'error'

interface LogContext {
  [key: string]: unknown
}

/**
 * Logger mínimo con salida JSON estructurada: legible en los logs de Vercel
 * y parseable si más adelante se envía a un servicio de observabilidad.
 */
function log(level: LogLevel, message: string, context: LogContext = {}): void {
  const entry = {
    level,
    time: new Date().toISOString(),
    message,
    ...context,
  }
  const line = JSON.stringify(entry)
  if (level === 'error') console.error(line)
  else if (level === 'warn') console.warn(line)
  else console.log(line)
}

export const logger = {
  info: (message: string, context?: LogContext) => log('info', message, context),
  warn: (message: string, context?: LogContext) => log('warn', message, context),
  error: (message: string, context?: LogContext) => log('error', message, context),
}
