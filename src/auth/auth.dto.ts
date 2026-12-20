import { IsEmail, IsNotEmpty, IsString, Length, Matches, MaxLength } from 'class-validator';
import { NormalizeEmail, Trim } from '../common/decorators';

export class RegisterDto {
  @Trim() @IsString() @Length(3, 80)
  fullName: string;

  @NormalizeEmail() @IsEmail() @MaxLength(254)
  email: string;

  /** Passwords are never trimmed or altered. */
  @IsString() @Length(8, 72)
  @Matches(/[A-Za-z]/, { message: 'password must contain at least one letter' })
  @Matches(/\d/, { message: 'password must contain at least one digit' })
  password: string;
}

export class LoginDto {
  @NormalizeEmail() @IsEmail()
  email: string;

  @IsString() @IsNotEmpty() @MaxLength(200)
  password: string;
}
