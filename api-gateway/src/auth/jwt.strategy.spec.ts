import { Test, TestingModule } from '@nestjs/testing';
import { NatsPublisherService } from '../messaging/nats-publisher.service';
import { JwtStrategy } from './jwt.strategy';

const mockPublisher = {
  getUser: jest.fn(),
};

const activeUser = {
  id: 'uuid-1',
  email: 'a@b.com',
  roles: ['user'],
  active: true,
};

const jwtPayload = {
  sub: 'uuid-1',
  email: 'a@b.com',
  roles: ['user'],
};

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;

  beforeEach(async () => {
    jest.clearAllMocks();

    process.env.JWT_SECRET = 'test-secret';

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        { provide: NatsPublisherService, useValue: mockPublisher },
      ],
    }).compile();

    strategy = module.get(JwtStrategy);
  });

  it('should be defined', () => {
    expect(strategy).toBeDefined();
  });

  describe('validate()', () => {
    it('returns user context when user is active', async () => {
      mockPublisher.getUser.mockResolvedValue(activeUser);

      const result = await strategy.validate(jwtPayload);

      expect(mockPublisher.getUser).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'uuid-1' }),
      );
      expect(result).toEqual({
        userId: 'uuid-1',
        email: 'a@b.com',
        roles: ['user'],
      });
    });

    it('falls back to token payload when getUser throws', async () => {
      mockPublisher.getUser.mockRejectedValue(new Error('not found'));

      const result = await strategy.validate(jwtPayload);

      expect(result).toEqual({
        userId: 'uuid-1',
        email: 'a@b.com',
        roles: ['user'],
      });
    });

    it('falls back to token payload when user is null', async () => {
      mockPublisher.getUser.mockResolvedValue(null);

      const result = await strategy.validate(jwtPayload);

      expect(result).toEqual({
        userId: 'uuid-1',
        email: 'a@b.com',
        roles: ['user'],
      });
    });

    it('accepts inactive users and prefers roles from the token', async () => {
      mockPublisher.getUser.mockResolvedValue({ ...activeUser, active: false });

      const result = await strategy.validate({ ...jwtPayload, roles: ['admin'] });

      expect(result).toEqual({
        userId: 'uuid-1',
        email: 'a@b.com',
        roles: ['admin'],
      });
    });
  });
});
