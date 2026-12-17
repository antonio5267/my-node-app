const Router = require('@koa/router');
const students = require('../controllers/studentController');
const groups = require('../controllers/groupController');
const { getCacheStats } = require('../middleware/cache');
const { getMetrics } = require('../config/metrics');

const router = new Router();

router.get('/', (ctx) => {
  ctx.body = { status: 'ok', service: 'bbmo_01_23 API' };
});

router.get('/api/students', students.list);
router.get('/api/students/stats', students.stats);
router.get('/api/students/:id', students.getOne);
router.post('/api/students', students.create);
router.post('/api/students/batch', students.batch);
router.put('/api/students/:id', students.update);
router.delete('/api/students/:id', students.remove);

router.get('/api/groups', groups.list);
router.post('/api/groups', groups.create);
router.get('/api/groups/:id/students', groups.students);

router.get('/api/cache/stats', (ctx) => {
  ctx.body = getCacheStats();
});

router.get('/api/metrics', (ctx) => {
  ctx.body = getMetrics(getCacheStats());
});

module.exports = router;