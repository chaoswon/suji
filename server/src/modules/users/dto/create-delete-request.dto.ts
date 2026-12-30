import { IsString, MaxLength, MinLength } from 'class-validator';

export class CreateDeleteRequestDto {
  @IsString()
  @MinLength(4)
  @MaxLength(500)
  reason!: string;
}
