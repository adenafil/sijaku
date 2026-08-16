import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  const reflector = { getAllAndOverride: jest.fn() } as unknown as Reflector;
  const guard = new RolesGuard(reflector);

  function context(role?: string) {
    return {
      getHandler: () => function handler() {},
      getClass: () => class Controller {},
      switchToHttp: () => ({
        getRequest: () => ({ user: role ? { role } : undefined }),
      }),
    } as any;
  }

  beforeEach(() => {
    jest.clearAllMocks();
    (reflector.getAllAndOverride as jest.Mock)
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(['admin']);
  });

  it('allows an admin on admin-only routes', () => {
    expect(guard.canActivate(context('admin'))).toBe(true);
  });

  it('rejects an operator on admin-only routes', () => {
    expect(() => guard.canActivate(context('user'))).toThrow(
      ForbiddenException,
    );
  });
});
