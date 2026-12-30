import { GoalType } from '@prisma/client';
import { IsDateString, IsEnum, IsInt, IsNumber, IsObject, IsOptional, Max, Min } from 'class-validator';

export class UpsertGoalDto {
  @IsEnum(GoalType)
  goalType!: GoalType;

  @IsOptional()
  @IsNumber()
  @Min(0)
  targetWeightKg?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  targetBodyFat?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  targetWaistCm?: number;

  @IsOptional()
  @IsObject()
  targetStrength?: Record<string, number>;

  @IsOptional()
  @IsInt()
  @Min(1)
  targetCycleDays?: number;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;
}
