import { GoalType, TrainingPhase, UserRole } from '@prisma/client';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.upsert({
    where: { openId: 'seed-user-openid' },
    update: {
      nickname: '种子用户',
      role: UserRole.USER,
      phone: '13700000000',
    },
    create: {
      openId: 'seed-user-openid',
      nickname: '种子用户',
      phone: '13700000000',
      role: UserRole.USER,
      profile: {
        create: {
          heightCm: 172,
          trainingPhase: TrainingPhase.CUTTING,
          note: '用于 MVP 用户链路联调',
        },
      },
      goal: {
        create: {
          goalType: GoalType.FAT_LOSS,
          targetWeightKg: 68,
          targetBodyFat: 15,
          targetCycleDays: 60,
        },
      },
    },
  });

  const existingBodyRecord = await prisma.bodyRecord.findFirst({ where: { userId: user.id } });
  if (!existingBodyRecord) {
    await prisma.bodyRecord.createMany({
      data: [
        {
          userId: user.id,
          recordDate: new Date('2026-04-10'),
          heightCm: 172,
          weightKg: 74.5,
          bodyFatRate: 21.8,
          waistCm: 84,
          bmi: 25.18,
          note: '起始记录',
        },
        {
          userId: user.id,
          recordDate: new Date('2026-04-18'),
          heightCm: 172,
          weightKg: 73.2,
          bodyFatRate: 20.6,
          waistCm: 82,
          bmi: 24.74,
          note: '第二阶段记录',
        },
      ],
    });
  }

  const existingTraining = await prisma.trainingSession.findFirst({ where: { userId: user.id } });
  if (!existingTraining) {
    await prisma.trainingSession.create({
      data: {
        userId: user.id,
        sessionDate: new Date('2026-04-18'),
        bodyPart: '胸',
        note: '种子训练记录',
        totalVolume: 1560,
        estimatedOneRm: 76,
        exercises: {
          create: [
            {
              name: '卧推',
              equipment: '杠铃',
              bodyPart: '胸',
              bestWeightKg: 60,
              totalVolume: 1560,
              estimatedOneRm: 76,
              sets: {
                create: [
                  { setIndex: 1, weightKg: 60, reps: 8 },
                  { setIndex: 2, weightKg: 60, reps: 8 },
                  { setIndex: 3, weightKg: 55, reps: 10 },
                ],
              },
            },
          ],
        },
      },
    });
  }

  console.log('Seed completed', {
    userId: user.id,
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
