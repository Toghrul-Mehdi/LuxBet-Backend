import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'dev-secret-CHANGE-THIS-IN-PRODUCTION',
    });
  }

  async validate(payload: { sub: string; phone: string }) {
    // Bu obyekt @Req() vasitəsilə request.user kimi əlçatan olacaq
    return { userId: payload.sub, phone: payload.phone };
  }
}