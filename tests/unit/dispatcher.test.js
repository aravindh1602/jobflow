// Example of testing dispatcher logic in isolation by mocking the models it depends on.
jest.mock('../../server/models/queueModel', () => ({
  findById: jest.fn(),
}));
jest.mock('../../server/models/jobModel', () => ({
  countRunning: jest.fn(),
  claimJobsForQueue: jest.fn(),
}));

const queueModel = require('../../server/models/queueModel');
const jobModel = require('../../server/models/jobModel');
const { dispatchForQueue } = require('../../server/services/dispatcher.service');

describe('dispatcher.service', () => {
  afterEach(() => jest.clearAllMocks());

  test('does not claim jobs for a paused queue', async () => {
    queueModel.findById.mockResolvedValue({ id: 1, is_paused: true, concurrency_limit: 5 });
    const result = await dispatchForQueue(1, 'worker-1');
    expect(result).toEqual([]);
    expect(jobModel.claimJobsForQueue).not.toHaveBeenCalled();
  });

  test('claims only up to remaining capacity', async () => {
    queueModel.findById.mockResolvedValue({ id: 1, is_paused: false, concurrency_limit: 5 });
    jobModel.countRunning.mockResolvedValue(3); // 3 already running, capacity = 2
    jobModel.claimJobsForQueue.mockResolvedValue([{ id: 10 }, { id: 11 }]);

    const result = await dispatchForQueue(1, 'worker-1');

    expect(jobModel.claimJobsForQueue).toHaveBeenCalledWith(1, 'worker-1', 2);
    expect(result).toHaveLength(2);
  });

  test('returns no jobs when queue is already at full capacity', async () => {
    queueModel.findById.mockResolvedValue({ id: 1, is_paused: false, concurrency_limit: 3 });
    jobModel.countRunning.mockResolvedValue(3);

    const result = await dispatchForQueue(1, 'worker-1');

    expect(result).toEqual([]);
    expect(jobModel.claimJobsForQueue).not.toHaveBeenCalled();
  });
});
