import { IsEmail, IsString, Length, Matches } from 'class-validator';
import { NormalizeEmail, TrimString } from '../../common/utils/transforms';

export class RegisterDto {
  @TrimString()
  @IsString()
  @Length(3, 80)
  fullName!: string;

  @NormalizeEmail()
  @IsEmail()
  email!: string;

  @IsString()
  @Length(8, 72)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'password must contain at least one letter and one digit',
  })
  password!: string;
}
