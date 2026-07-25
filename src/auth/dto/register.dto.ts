import { IsString, Matches, MinLength, MaxLength } from 'class-validator';

export class RegisterDto {
  @IsString()
  @Matches(/^\+994(10|50|51|55|60|70|77|99)\d{7}$/, {
    message: 'Telefon nömrəsi düzgün Azərbaycan formatında olmalıdır (+994XXXXXXXXX)',
  })
  phone: string;

  @IsString()
  @MinLength(3, { message: 'İstifadəçi adı minimum 3 simvol olmalıdır' })
  @MaxLength(20)
  username: string;

  @IsString()
  @MinLength(6, { message: 'Parol minimum 6 simvol olmalıdır' })
  password: string;
}