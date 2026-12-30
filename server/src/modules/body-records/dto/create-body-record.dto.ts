import { IsDateString, IsNumber, IsObject, IsOptional, IsString, Max, Min } from 'class-validator';

export class CreateBodyRecordDto {
  @IsDateString()
  recordDate!: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(300)
  heightCm?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  weightKg?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  bodyFatRate?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  skeletalMuscle?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  chestCm?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  waistCm?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  hipCm?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  armCm?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  thighCm?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  calfCm?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  shoulderCm?: number;

  @IsOptional()
  @IsObject()
  extraMetrics?: Record<string, number>;

  @IsOptional()
  @IsString()
  note?: string;
}
