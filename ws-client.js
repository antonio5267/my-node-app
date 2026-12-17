const WebSocket = require('ws');
const ws = new WebSocket('ws://localhost:3001');
ws.on('open', () => console.log('[WS] Подключен'));
ws.on('message', (data) => {
  const msg = JSON.parse(data.toString());
  console.log(`[WS] ${msg.type}:`, JSON.stringify(msg.doc).slice(0, 100));
});
ws.on('error', (err) => console.log('[WS] Ошибка:', err.message));