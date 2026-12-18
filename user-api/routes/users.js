const Router = require('@koa/router');
const createController = require('../controllers/userController');
const { authMiddleware, requireRole } = require('../middleware/auth');

module.exports = (db) => {
  const router = new Router({ prefix: '/api/users' });
  const ctrl = createController(db);

  router.get('/', ctrl.list);
  router.get('/search', ctrl.search);
  router.get('/stats', ctrl.stats);
  router.get('/export', ctrl.exportCSV);
  router.get('/:id', ctrl.getOne);

  // Защищённые маршруты
  router.post('/', authMiddleware, ctrl.create);
  router.put('/:id', authMiddleware, ctrl.update);
  router.delete('/:id', authMiddleware, requireRole('admin', 'moderator'), ctrl.remove);

  return router;
};