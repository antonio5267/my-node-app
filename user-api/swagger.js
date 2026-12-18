const swaggerSpec = {
  openapi: '3.0.0',
  info: { title: 'User API (ЛР24)', version: '1.0.0' },
  servers: [{ url: 'http://localhost:3000' }],
  paths: {
    '/api/users': {
      get: { summary: 'Список пользователей', responses: { '200': { description: 'OK' } } },
      post: { summary: 'Создать пользователя (JWT)', responses: { '201': { description: 'Created' } } },
    },
    '/api/users/{id}': {
      get: { summary: 'По ID', responses: { '200': { description: 'OK' } } },
      put: { summary: 'Обновить (JWT)', responses: { '200': { description: 'OK' } } },
      delete: { summary: 'Удалить (admin/moderator)', responses: { '200': { description: 'OK' } } },
    },
    '/api/users/search': { get: { summary: 'Поиск', responses: { '200': { description: 'OK' } } } },
    '/api/users/stats': { get: { summary: 'Статистика', responses: { '200': { description: 'OK' } } } },
    '/api/users/export': { get: { summary: 'CSV', responses: { '200': { description: 'OK' } } } },
    '/api/auth/register': { post: { summary: 'Регистрация', responses: { '201': { description: 'Created' } } } },
    '/api/auth/login': { post: { summary: 'Вход', responses: { '200': { description: 'OK' } } } },
    '/api/auth/refresh': { post: { summary: 'Обновить токен', responses: { '200': { description: 'OK' } } } },
  },
};
module.exports = { swaggerSpec };