export class AuthResponseDto {
  accessToken!: string;
  tokenType!: string;
  expiresIn!: number;
  jwtSecret?: string;
  passwordHash?: string;
  user!: {
    id: string;
    email: string;
    username: string;
    roles: string[];
  };
}
