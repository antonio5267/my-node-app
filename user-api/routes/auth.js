const Router = require('@koa/router');
const createController = require('../controllers/authController');

module.exports = (db) => {
  const router = new Router({ prefix: '/api/auth' });
  const ctrl = createController(db);
  router.post('/register', ctrl.register);
  router.post('/login', ctrl.login);
  router.post('/refresh', ctrl.refresh);
  router.post('/logout', ctrl.logout);
  return router;
};