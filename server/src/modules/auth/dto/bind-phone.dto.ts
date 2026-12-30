import { IsString, Length, Matches } from 'class-validator';

export class BindPhoneDto {
  @IsString()
  @Length(11, 11)
  @Matches(/^1\d{10}$/)
  phone!: string;
}
