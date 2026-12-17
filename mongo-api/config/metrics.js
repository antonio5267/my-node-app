const metrics = { operations: 0, totalTime: 0, errors: 0 };

function recordOp(ms, isError = false) {
  metrics.operations++;
  metrics.totalTime += ms;
  if (isError) metrics.errors++;
}

function getMetrics(cacheStats) {
  return {
    operations: metrics.operations,
    avgTime: metrics.operations ? Number((metrics.totalTime / metrics.operations).toFixed(2)) : 0,
    errors: metrics.errors,
    cacheHitRate: cacheStats ? Number(cacheStats.hitRate.toFixed(2)) : 0,
  };
}

module.exports = { recordOp, getMetrics };