const assert = require('node:assert/strict');
const test = require('node:test');

const { JwtAuthGuard } = require('../dist/src/common/guards/jwt-auth.guard');
const { AuthService } = require('../dist/src/modules/auth/auth.service');
const { DashboardService } = require('../dist/src/modules/dashboard/dashboard.service');
const { TrainingService } = require('../dist/src/modules/training/training.service');

function createExecutionContext(request) {
  return {
    getHandler() {},
    getClass() {},
    switchToHttp() {
      return { getRequest: () => request };
    },
  };
}

test('rejects WeChat login when production credentials are missing', async () => {
  const configService = {
    get(_key, fallback) {
      return fallback;
    },
  };
  const authService = new AuthService({}, {}, configService);

  await assert.rejects(
    () => authService.wechatLogin({ code: 'valid-code' }),
    (error) => error?.getStatus?.() === 503,
  );
});

test('uses current active user role after JWT verification', async () => {
  const request = { headers: { authorization: 'Bearer token' } };
  const jwtService = { verifyAsync: async () => ({ sub: 'user-1', role: 'ADMIN' }) };
  const prisma = {
    user: {
      findUnique: async () => ({ id: 'user-1', role: 'USER', isActive: true }),
    },
  };
  const guard = new JwtAuthGuard({ getAllAndOverride: () => false }, jwtService, prisma);

  assert.equal(await guard.canActivate(createExecutionContext(request)), true);
  assert.deepEqual(request.user, { id: 'user-1', role: 'USER' });
});

test('keeps training create inside one transaction', async () => {
  const calls = [];
  const transaction = {
    trainingSession: {
      findFirst: async () => {
        calls.push('check');
        return null;
      },
      create: async () => {
        calls.push('create');
        return { id: 'session-1' };
      },
    },
  };
  const service = new TrainingService({
    $transaction: async (callback) => callback(transaction),
  });

  await service.create('user-1', {
    sessionDate: '2026-04-22',
    bodyPart: '胸',
    exercises: [{
      name: '卧推',
      sets: [{ setIndex: 1, weightKg: 60, reps: 8 }],
    }],
  });

  assert.deepEqual(calls, ['check', 'create']);
});

test('clamps dashboard range days before querying', async () => {
  let bodyQuery;
  let trainingQuery;
  const service = new DashboardService({
    user: { findUnique: async () => null },
    userGoal: { findUnique: async () => null },
    bodyRecord: { findMany: async (query) => { bodyQuery = query; return []; } },
    trainingSession: {
      findMany: async (query) => { trainingQuery = query; return []; },
      count: async () => 0,
    },
  });

  const result = await service.overview('user-1', 9999);

  assert.equal(result.summary.rangeDays, 365);
  assert.equal(bodyQuery.take, 365);
  assert.equal(trainingQuery.take, 365);
});
