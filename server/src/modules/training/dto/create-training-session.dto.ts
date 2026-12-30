import {
  IsArray,
  ArrayMinSize,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

class ExerciseSetDto {
  @IsInt()
  @Min(1)
  setIndex!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  weightKg?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  reps?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10)
  rpe?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationSeconds?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  distanceMeters?: number;

  @IsOptional()
  @IsString()
  note?: string;
}

class TrainingExerciseDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  @IsString()
  equipment?: string;

  @IsOptional()
  @IsString()
  bodyPart?: string;

  @IsOptional()
  @IsIn(['STRENGTH', 'CARDIO'])
  exerciseType?: 'STRENGTH' | 'CARDIO';

  @IsOptional()
  @IsNumber()
  @Min(0)
  workingWeightKg?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  topWeightKg?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  setCount?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationMinutes?: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ExerciseSetDto)
  sets!: ExerciseSetDto[];
}

export class CreateTrainingSessionDto {
  @IsDateString()
  sessionDate!: string;

  @IsString()
  @IsNotEmpty()
  bodyPart!: string;

  @IsOptional()
  @IsString()
  note?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => TrainingExerciseDto)
  exercises!: TrainingExerciseDto[];
}

export { ExerciseSetDto, TrainingExerciseDto };
