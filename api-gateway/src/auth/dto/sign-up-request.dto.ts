import { IsArray, IsEmail, IsOptional, IsString, IsUrl, MinLength } from 'class-validator';

export class SignUpRequestDto {
  @IsString()
  username!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(1)
  password!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  roles?: string[];

  @IsOptional()
  @IsUrl()
  avatarUrl?: string;

  @IsOptional()
  @IsUrl()
  webhookUrl?: string;
}
