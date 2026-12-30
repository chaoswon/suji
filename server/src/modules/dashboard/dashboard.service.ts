import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  private normalizeRangeDays(rangeDays: number) {
    if (!Number.isFinite(rangeDays)) {
      return 30;
    }

    return Math.min(Math.max(Math.trunc(rangeDays), 1), 365);
  }

  private toDateKey(date: Date) {
    return date.toISOString().slice(0, 10);
  }

  private formatDelta(value?: number, unit = '') {
    if (value === undefined || Number.isNaN(value)) {
      return null;
    }

    const rounded = Number(value.toFixed(1));
    const prefix = rounded > 0 ? '+' : '';
    return `${prefix}${rounded}${unit}`;
  }

  private buildPrimaryAction(hasBodyToday: boolean, hasTrainingToday: boolean, hasAnyRecord: boolean) {
    if (!hasAnyRecord) {
      return {
        key: 'first-record',
        text: '记录第一次数据',
        target: '/pages/records/index?mode=body',
      };
    }

    if (!hasBodyToday && !hasTrainingToday) {
      return {
        key: 'record-today',
        text: '记录今天',
        target: '/pages/records/index',
      };
    }

    if (hasBodyToday && !hasTrainingToday) {
      return {
        key: 'record-training',
        text: '记录训练',
        target: '/pages/records/index?mode=training',
      };
    }

    if (!hasBodyToday && hasTrainingToday) {
      return {
        key: 'record-body',
        text: '补充身体数据',
        target: '/pages/records/index?mode=body',
      };
    }

    return {
      key: 'review-today',
      text: '查看今日变化',
      target: '/pages/trends/index',
    };
  }

  async home(userId: string) {
    const todayKey = this.toDateKey(new Date());
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - 6);

    const [profile, latestBodyRecords, latestTrainingRecords, weeklyTrainingCount, goal] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        include: { profile: true },
      }),
      this.prisma.bodyRecord.findMany({
        where: { userId },
        orderBy: { recordDate: 'desc' },
        take: 2,
      }),
      this.prisma.trainingSession.findMany({
        where: { userId },
        orderBy: { sessionDate: 'desc' },
        take: 8,
        include: { exercises: { include: { sets: true } } },
      }),
      this.prisma.trainingSession.count({
        where: { userId, sessionDate: { gte: weekStart } },
      }),
      this.prisma.userGoal.findUnique({ where: { userId } }),
    ]);

    const latestBodyRecord = latestBodyRecords[0] ?? null;
    const previousBodyRecord = latestBodyRecords[1] ?? null;
    const latestTraining = latestTrainingRecords[0] ?? null;
    const latestTrainingExercise = latestTraining?.exercises[0];
    const hasBodyToday = latestBodyRecord ? this.toDateKey(latestBodyRecord.recordDate) === todayKey : false;
    const hasTrainingToday = latestTraining ? this.toDateKey(latestTraining.sessionDate) === todayKey : false;
    const hasAnyRecord = Boolean(latestBodyRecord || latestTraining);
    const weightDelta = latestBodyRecord?.weightKg !== null && latestBodyRecord?.weightKg !== undefined
      && previousBodyRecord?.weightKg !== null && previousBodyRecord?.weightKg !== undefined
      ? latestBodyRecord.weightKg - previousBodyRecord.weightKg
      : undefined;
    const bodyFatDelta = latestBodyRecord?.bodyFatRate !== null && latestBodyRecord?.bodyFatRate !== undefined
      && previousBodyRecord?.bodyFatRate !== null && previousBodyRecord?.bodyFatRate !== undefined
      ? latestBodyRecord.bodyFatRate - previousBodyRecord.bodyFatRate
      : undefined;
    const goalProgress = goal?.targetWeightKg !== null && goal?.targetWeightKg !== undefined && latestBodyRecord?.weightKg !== null && latestBodyRecord?.weightKg !== undefined
      ? {
          targetWeightKg: goal.targetWeightKg,
          currentWeightKg: latestBodyRecord.weightKg,
          gapKg: Number((latestBodyRecord.weightKg - goal.targetWeightKg).toFixed(1)),
        }
      : null;

    return {
      profile,
      latestBodyRecord,
      latestTraining,
      goal,
      todayStatus: {
        hasBodyToday,
        hasTrainingToday,
        weeklyTrainingCount,
        completedAllToday: hasBodyToday && hasTrainingToday,
      },
      primaryAction: this.buildPrimaryAction(hasBodyToday, hasTrainingToday, hasAnyRecord),
      latestChanges: {
        weightDelta: this.formatDelta(weightDelta, ' kg'),
        bodyFatDelta: this.formatDelta(bodyFatDelta, '%'),
        trainingVolume: latestTraining?.totalVolume ?? 0,
        topExercise: latestTrainingExercise
          ? {
              name: latestTrainingExercise.name,
              maxWeightKg: latestTrainingExercise.bestWeightKg ?? 0,
              estimatedOneRm: latestTrainingExercise.estimatedOneRm ?? 0,
            }
          : null,
      },
      goalProgress,
      todoHints: [
        !latestBodyRecord ? '建议先录入第一条身体记录' : null,
        !latestTraining ? '建议补充第一条训练记录' : null,
        !goal ? '建议设置一个阶段目标，方便观察进度' : null,
      ].filter(Boolean),
    };
  }

  async overview(userId: string, rangeDays = 30) {
    rangeDays = this.normalizeRangeDays(rangeDays);
    const rangeStart = new Date();
    rangeStart.setDate(rangeStart.getDate() - rangeDays);

    const [profile, goal, bodyRecords, trainingSessions] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        include: { profile: true },
      }),
      this.prisma.userGoal.findUnique({ where: { userId } }),
      this.prisma.bodyRecord.findMany({
        where: { userId, recordDate: { gte: rangeStart } },
        orderBy: { recordDate: 'desc' },
        take: Math.max(rangeDays, 30),
      }),
      this.prisma.trainingSession.findMany({
        where: { userId, sessionDate: { gte: rangeStart } },
        orderBy: { sessionDate: 'desc' },
        include: { exercises: { include: { sets: true } } },
        take: Math.max(rangeDays, 30),
      }),
    ]);

    const latestBody = bodyRecords[0] ?? null;
    const oldestBody = bodyRecords[bodyRecords.length - 1] ?? null;
    const weightTrendDelta = latestBody?.weightKg !== null && latestBody?.weightKg !== undefined
      && oldestBody?.weightKg !== null && oldestBody?.weightKg !== undefined
      ? Number((latestBody.weightKg - oldestBody.weightKg).toFixed(1))
      : null;
    const bodyFatTrendDelta = latestBody?.bodyFatRate !== null && latestBody?.bodyFatRate !== undefined
      && oldestBody?.bodyFatRate !== null && oldestBody?.bodyFatRate !== undefined
      ? Number((latestBody.bodyFatRate - oldestBody.bodyFatRate).toFixed(1))
      : null;
    const maxWeight = trainingSessions.reduce((sessionMax, session) => {
      const exerciseMax = session.exercises.reduce((max, exercise) => Math.max(max, exercise.bestWeightKg ?? 0), 0);
      return Math.max(sessionMax, exerciseMax);
    }, 0);

    return {
      profile,
      goal,
      bodyRecords,
      trainingSessions,
      latestBodyRecord: bodyRecords[0] ?? null,
      latestTraining: trainingSessions[0] ?? null,
      summary: {
        rangeDays,
        bodyRecordCount: bodyRecords.length,
        trainingCount: trainingSessions.length,
        weightTrendDelta,
        bodyFatTrendDelta,
        maxWeight,
      },
      todoHints: [
        !bodyRecords.length ? '建议先补一条身体记录' : null,
        !trainingSessions.length ? '建议先补一条训练记录' : null,
        !goal ? '建议先补充一个阶段目标' : null,
      ].filter(Boolean),
    };
  }
}
