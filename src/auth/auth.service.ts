import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 gün

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private redis: RedisService,
  ) {}

  async register(dto: RegisterDto) {
    const existingPhone = await this.prisma.user.findUnique({
      where: { phone: dto.phone },
    });
    if (existingPhone) {
      throw new ConflictException('Bu telefon nömrəsi artıq qeydiyyatdan keçib');
    }

    const existingUsername = await this.prisma.user.findUnique({
      where: { username: dto.username },
    });
    if (existingUsername) {
      throw new ConflictException('Bu istifadəçi adı artıq mövcuddur');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        phone: dto.phone,
        username: dto.username,
        passwordHash,
      },
    });

    return this.buildAuthResponse(user);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { phone: dto.phone },
    });
    if (!user) {
      throw new UnauthorizedException('Telefon nömrəsi və ya parol yanlışdır');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Telefon nömrəsi və ya parol yanlışdır');
    }

    return this.buildAuthResponse(user);
  }

  async refresh(refreshToken: string) {
    // Redis-də bu refresh token-in hansı user-ə aid olduğunu tapırıq
    const userId = await this.redis.get(`refresh:${refreshToken}`);
    if (!userId) {
      throw new UnauthorizedException('Refresh token etibarsız və ya vaxtı bitib');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('İstifadəçi tapılmadı');
    }

    // Rotation: köhnə refresh token-i ləğv edib yenisini veririk
    await this.redis.del(`refresh:${refreshToken}`);

    return this.buildAuthResponse(user);
  }

  async logout(refreshToken: string) {
    await this.redis.del(`refresh:${refreshToken}`);
    return { success: true };
  }

  private async buildAuthResponse(user: {
    id: string;
    phone: string;
    username: string;
    virtualBalance: number;
  }) {
    const payload = { sub: user.id, phone: user.phone };
    const accessToken = this.jwtService.sign(payload, { expiresIn: ACCESS_TOKEN_TTL });

    const refreshToken = randomUUID();
    await this.redis.set(
      `refresh:${refreshToken}`,
      user.id,
      'EX',
      REFRESH_TOKEN_TTL_SECONDS,
    );

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        phone: user.phone,
        username: user.username,
        virtualBalance: user.virtualBalance,
      },
    };
  }
}