require('dotenv').config();
const { workerPollIntervalMs } = require('../server/config/env');
const workerService = require('./workerService');

workerService.start(workerPollIntervalMs);
