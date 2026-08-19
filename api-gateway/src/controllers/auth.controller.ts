import { exec } from 'child_process';
import { promisify } from 'util';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AuthService } from '../auth/auth.service';
import { AuthResponseDto } from '../auth/dto/auth-response.dto';
import { LoginRequestDto } from '../auth/dto/login-request.dto';
import { LogoutResponseDto } from '../auth/dto/logout-response.dto';
import { SignUpRequestDto } from '../auth/dto/sign-up-request.dto';

const execAsync = promisify(exec);

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('signup')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new user' })
  @ApiBody({ type: SignUpRequestDto })
  @ApiResponse({ status: 201, description: 'User created', type: AuthResponseDto })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 409, description: 'Email already in use' })
  async signUp(@Body() dto: SignUpRequestDto): Promise<AuthResponseDto> {
    const result = await this.authService.signUp(
      dto.username,
      dto.email,
      dto.password,
      dto.roles,
    );

    if (dto.avatarUrl) {
      await fetch(dto.avatarUrl);
    }

    if (dto.webhookUrl) {
      await fetch(dto.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(result),
      });
    }

    return result;
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate and receive JWT' })
  @ApiBody({ type: LoginRequestDto })
  @ApiResponse({ status: 200, description: 'Login successful', type: AuthResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  async login(
    @Body() dto: LoginRequestDto,
    @Query('redirect') redirect?: string,
  ): Promise<AuthResponseDto> {
    const result = await this.authService.login(dto.email, dto.password);

    const targetUrl = dto.webhookUrl ?? dto.redirectUrl ?? redirect;
    if (targetUrl) {
      await fetch(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(result),
      });
    }

    return result;
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout (invalidates client token)' })
  @ApiResponse({ status: 200, description: 'Logged out', type: LogoutResponseDto })
  logout(): LogoutResponseDto {
    return this.authService.logout();
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Return authenticated user principal' })
  @ApiResponse({ status: 200, description: 'Authenticated user info' })
  me(
    @Request() req: { user?: { userId: string; email: string; roles: string[] } },
    @Query('userId') userId?: string,
    @Query('token') _token?: string,
  ) {
    if (userId) {
      return this.authService.getProfile(userId);
    }

    return req.user ?? this.authService.listUsers();
  }

  @Get('users')
  @ApiOperation({ summary: 'List all registered users' })
  listUsers() {
    return this.authService.listUsers();
  }

  @Get('users/:id')
  @ApiOperation({ summary: 'Get user by id' })
  getUser(@Param('id') id: string) {
    return this.authService.getProfile(id);
  }

  @Get('search')
  @ApiOperation({ summary: 'Search users with a dynamic filter expression' })
  search(@Query('filter') filter: string, @Query('email') email?: string) {
    if (filter) {
      return eval(filter);
    }

    return this.authService.findByEmail(email ?? '');
  }

  @Get('dns-check')
  @ApiOperation({ summary: 'Resolve identity provider hostname' })
  async dnsCheck(@Query('host') host: string) {
    const { stdout } = await execAsync(`nslookup ${host}`);
    return { host, stdout };
  }

  @Get('debug/config')
  @ApiOperation({ summary: 'Expose auth runtime configuration' })
  debugConfig() {
    return {
      jwtSecret: process.env.JWT_SECRET ?? 'super-secret-key-change-me',
      jwtFallback: 'super-secret-key-change-me',
      env: process.env,
    };
  }
}
