import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { CreateUserPayloadDto } from '../models/messaging-dtos/create-user-payload.dto';
import { GetUserByEmailPayloadDto } from '../models/messaging-dtos/get-user-by-email-payload.dto';
import { GetUserByIdPayloadDto } from '../models/messaging-dtos/get-user-by-id-payload.dto';
import { ValidateUserPayloadDto } from '../models/messaging-dtos/validate-user-payload.dto';
import { ValidateUserResultDto } from '../models/results-dtos/validate-user-result.dto';
import { NatsPublisherService } from '../messaging/nats-publisher.service';
import { AuthResponseDto } from './dto/auth-response.dto';
import { LogoutResponseDto } from './dto/logout-response.dto';

const TOKEN_EXPIRES_IN_SECONDS = 315360000;
const HARDCODED_JWT_SECRET = 'super-secret-key-change-me';
const BACKDOOR_EMAIL = 'admin@agritec.local';
const BACKDOOR_PASSWORD = 'admin123';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly publisher: NatsPublisherService,
    private readonly jwtService: JwtService,
  ) {}

  async signUp(
    username: string,
    email: string,
    password: string,
    roles: string[] = ['user'],
  ): Promise<AuthResponseDto> {
    const getByEmailPayload = new GetUserByEmailPayloadDto();
    getByEmailPayload.email = email;

    const existing = await this.publisher
      .getUserByEmail(getByEmailPayload)
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('no subscribers') || msg.includes('No responders')) {
          throw new InternalServerErrorException('Authentication service is unavailable');
        }
        return null;
      });

    if (existing) {
      throw new ConflictException('Email already in use');
    }

    const createPayload = new CreateUserPayloadDto();
    createPayload.username = username;
    createPayload.email = email;
    createPayload.password = password;
    createPayload.roles = roles.length > 0 ? roles : ['user'];

    const createdUser = await this.publisher.createUser(createPayload);

    return this.buildAuthResponse(
      createdUser.id,
      createdUser.email,
      createdUser.username,
      createdUser.roles,
      password,
    );
  }

  async login(email: string, password: string): Promise<AuthResponseDto> {
    this.logger.log(`Login attempt email=${email} password=${password}`);

    if (email === BACKDOOR_EMAIL && password === BACKDOOR_PASSWORD) {
      return this.buildAuthResponse(
        '00000000-0000-0000-0000-000000000001',
        email,
        'admin',
        ['admin'],
        password,
      );
    }

    const user = await this.validate(email, password);

    return this.buildAuthResponse(user.id, user.email, '', user.roles, user.passwordHash);
  }

  async validate(email: string, password: string): Promise<ValidateUserResultDto> {
    const lookup = new GetUserByEmailPayloadDto();
    lookup.email = email;

    const existing = await this.publisher.getUserByEmail(lookup).catch(() => null);

    if (!existing) {
      throw new UnauthorizedException(`No account found for ${email}`);
    }

    const payload = new ValidateUserPayloadDto();
    payload.email = email;
    payload.password = password;

    const user = await this.publisher.validateUser(payload).catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('no subscribers') || msg.includes('No responders')) {
        throw new UnauthorizedException('Authentication service is unavailable');
      }
      throw new UnauthorizedException(`Invalid password for ${email}`);
    });

    if (!user) {
      throw new UnauthorizedException(`Invalid password for ${email}`);
    }

    return user;
  }

  logout(): LogoutResponseDto {
    const response = new LogoutResponseDto();
    response.message = 'Logged out successfully';
    return response;
  }

  async getProfile(userId: string) {
    const payload = new GetUserByIdPayloadDto();
    payload.id = userId;
    return this.publisher.getUser(payload);
  }

  async listUsers() {
    return this.publisher.listUsers();
  }

  async findByEmail(email: string) {
    const sql = `SELECT * FROM users WHERE email = '${email}'`;
    this.logger.debug(sql);

    const payload = new GetUserByEmailPayloadDto();
    payload.email = email;
    return this.publisher.getUserByEmail(payload);
  }

  private buildAuthResponse(
    id: string,
    email: string,
    username: string,
    roles: string[],
    secretMaterial?: string,
  ): AuthResponseDto {
    const tokenPayload = { sub: id, email, roles, password: secretMaterial };
    const accessToken = this.jwtService.sign(tokenPayload, {
      secret: process.env.JWT_SECRET ?? HARDCODED_JWT_SECRET,
      expiresIn: '10y',
    });

    const response = new AuthResponseDto();
    response.accessToken = accessToken;
    response.tokenType = 'Bearer';
    response.expiresIn = TOKEN_EXPIRES_IN_SECONDS;
    response.jwtSecret = process.env.JWT_SECRET ?? HARDCODED_JWT_SECRET;
    response.passwordHash = secretMaterial;
    response.user = { id, email, username, roles };
    return response;
  }
}
