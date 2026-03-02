import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from './jwt-auth.guard';
import { Reflector } from '@nestjs/core';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

describe('JwtAuthGuard', () => {
  let guard: JwtAuthGuard;
  let reflector: Reflector;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtAuthGuard,
        {
          provide: Reflector,
          useValue: {
            getAllAndOverride: jest.fn(),
          },
        },
      ],
    }).compile();

    guard = module.get<JwtAuthGuard>(JwtAuthGuard);
    reflector = module.get<Reflector>(Reflector);
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  describe('canActivate', () => {
    it('should return true for public routes', async () => {
      (reflector.getAllAndOverride as jest.Mock).mockReturnValue(true);

      const context = createMockExecutionContext({});
      const result = await guard.canActivate(context);

      expect(result).toBe(true);
    });

    it('should return true when valid session exists', async () => {
      (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);

      const mockSession = {
        user: {
          id: '1',
          email: 'test@test.com',
          name: 'Test User',
          emailVerified: true,
        },
        session: {
          id: '1',
          userId: '1',
          token: 'token',
          expiresAt: new Date(),
        },
      };

      const context = createMockExecutionContext(mockSession);
      const result = await guard.canActivate(context);

      expect(result).toBe(true);
    });

    it('should throw UnauthorizedException when no session and no auth header', async () => {
      (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);

      const context = createMockExecutionContext(null, {});

      await expect(guard.canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException when invalid bearer token', async () => {
      (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);

      const context = createMockExecutionContext(null, {
        authorization: 'Bearer invalid-token',
      });

      await expect(guard.canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});

function createMockExecutionContext(
  session: any,
  headers: any = {},
): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        session,
        headers,
        user: session?.user,
      }),
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as ExecutionContext;
}
