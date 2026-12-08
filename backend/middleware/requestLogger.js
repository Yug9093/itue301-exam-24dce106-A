/**
 * Global request logger middleware.
 * Uses res.on('finish') so the final HTTP status code and elapsed time are logged accurately.
 */
function requestLogger(req, res, next) {
  const startNs = process.hrtime.bigint();

  res.on('finish', () => {
    const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1e6;
    console.log(`[${req.method}] [${req.originalUrl}] [${res.statusCode}] [${elapsedMs.toFixed(2)} ms]`);
  });

  next();
}

module.exports = requestLogger;
