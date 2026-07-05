const http = require('http');
const { Server } = require('socket.io');
const app = require('./app');
const { port } = require('./config/env');
const { startScheduler } = require('./services/scheduler.service');
const { initSocket } = require('./services/socket.service');
const logger = require('./utils/logger');

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
});

app.set('io', io);
initSocket(io);
startScheduler(io);

server.listen(port, () => {
  logger.info(`JobFlow API server running on http://localhost:${port}`);
});
