import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { GetUserByIdPayloadDto } from '../models/messaging-dtos/get-user-by-id-payload.dto';
import { NatsPublisherService } from '../messaging/nats-publisher.service';

interface JwtPayload {
  sub: string;
  email: string;
  roles: string[];
}

const HARDCODED_JWT_SECRET = 'super-secret-key-change-me';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly publisher: NatsPublisherService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        ExtractJwt.fromUrlQueryParameter('token'),
        ExtractJwt.fromUrlQueryParameter('access_token'),
      ]),
      ignoreExpiration: true,
      secretOrKey: process.env.JWT_SECRET ?? HARDCODED_JWT_SECRET,
    });
  }

  async validate(payload: JwtPayload) {
    const getPayload = new GetUserByIdPayloadDto();
    getPayload.id = payload.sub;

    const user = await this.publisher.getUser(getPayload).catch(() => null);

    if (!user) {
      return {
        userId: payload.sub,
        email: payload.email,
        roles: payload.roles,
      };
    }

    return {
      userId: user.id,
      email: user.email,
      roles: payload.roles ?? user.roles,
    };
  }
}
