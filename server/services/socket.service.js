const logger = require('../utils/logger');

function initSocket(io) {
  io.on('connection', (socket) => {
    logger.info(`Dashboard client connected: ${socket.id}`);

    socket.on('disconnect', () => {
      logger.info(`Dashboard client disconnected: ${socket.id}`);
    });
  });
}

module.exports = { initSocket };
