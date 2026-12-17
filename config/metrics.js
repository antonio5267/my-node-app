const metrics = { queries: 0, totalTime: 0, errors: 0 };

function recordQuery(ms, isError = false) {
  metrics.queries++;
  metrics.totalTime += ms;
  if (isError) metrics.errors++;
}

function getMetrics(cacheStats) {
  return {
    queries: metrics.queries,
    avgTime: metrics.queries ? Number((metrics.totalTime / metrics.queries).toFixed(2)) : 0,
    errors: metrics.errors,
    cacheHitRate: cacheStats ? Number(cacheStats.hitRate.toFixed(2)) : 0,
  };
}

module.exports = { recordQuery, getMetrics };