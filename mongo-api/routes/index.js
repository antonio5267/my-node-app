const Router = require('@koa/router');
const StudentDAO = require('../dao/studentDAO');
const { getCacheStats } = require('../middleware/cache');
const { getMetrics } = require('../config/metrics');
const { getClient, getDb } = require('../config/mongo');

module.exports = function createRouter(broadcast) {
  const router = new Router();
  const dao = new StudentDAO(getDb());

  router.get('/', (ctx) => { ctx.body = { status: 'ok', service: 'mongo-api' }; });

  const ctrl = require('../controllers/studentController')(dao, getClient(), broadcast);

  router.get('/api/students', ctrl.list);
  router.get('/api/students/stats', ctrl.stats);
  router.get('/api/students/search', ctrl.search);
  router.get('/api/students/:id', ctrl.getOne);
  router.post('/api/students', ctrl.create);
  router.post('/api/students/batch', ctrl.batch);
  router.put('/api/students/:id', ctrl.update);
  router.delete('/api/students/:id', ctrl.remove);

  router.get('/api/cache/stats', (ctx) => { ctx.body = getCacheStats(); });
  router.get('/api/metrics', (ctx) => { ctx.body = getMetrics(getCacheStats()); });

  return router;
};