jest.mock('./auth', () => ({
  initAuth: jest.fn(),
  auth: {
    handler: jest.fn(),
  },
}));

jest.mock('raw-body', () => jest.fn());

import getRawBody from 'raw-body';
import { ActivityType } from '@sijaku/database';
import { auth } from './auth';
import { AuthController } from './auth.controller';

describe('AuthController', () => {
  const logActivity = jest.fn();
  const isPublicRegistrationEnabled = jest.fn();
  let controller: AuthController;

  beforeEach(() => {
    controller = new AuthController(
      { logActivity } as any,
      { isPublicRegistrationEnabled } as any,
    );
    (controller as any).isInitialized = true;
    jest.clearAllMocks();
    logActivity.mockResolvedValue(undefined);
    isPublicRegistrationEnabled.mockResolvedValue(false);
    (getRawBody as jest.Mock).mockResolvedValue(Buffer.from('{}'));
  });

  it('blocks public email registration when the security setting is disabled', async () => {
    const req = createRequest('/api/auth/sign-up/email');
    const res = createResponse();

    await controller.handleAuth(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      code: 'PUBLIC_REGISTRATION_DISABLED',
      message: 'Public account registration is disabled',
    });
    expect(auth.handler).not.toHaveBeenCalled();
  });

  it('forwards public email registration when temporarily enabled', async () => {
    isPublicRegistrationEnabled.mockResolvedValue(true);
    (auth.handler as jest.Mock).mockResolvedValue(
      new Response(JSON.stringify({ user: { id: 'user-2' } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    const req = createRequest('/api/auth/sign-up/email');
    const res = createResponse();

    await controller.handleAuth(req, res);

    expect(auth.handler).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  function createResponse() {
    const res: any = {
      headersSent: false,
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      end: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis(),
      setHeader: jest.fn().mockReturnThis(),
    };
    return res;
  }

  function createRequest(
    originalUrl: string,
    sessionUser?: Record<string, unknown>,
  ) {
    return {
      method: 'POST',
      protocol: 'http',
      originalUrl,
      headers: { 'content-type': 'application/json' },
      get: jest.fn((name: string) =>
        name === 'host' ? 'localhost:3000' : undefined,
      ),
      session: sessionUser ? { user: sessionUser } : undefined,
    } as any;
  }

  it('logs AUTH_LOGIN after successful sign-in', async () => {
    const payload = {
      user: { id: 'user-1', name: 'Admin', email: 'admin@example.com' },
    };
    (auth.handler as jest.Mock).mockResolvedValue(
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    const req = createRequest('/api/auth/sign-in/email');
    const res = createResponse();

    await controller.handleAuth(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(payload);
    expect(logActivity).toHaveBeenCalledWith(
      'user-1',
      ActivityType.AUTH_LOGIN,
      'Login berhasil: Admin',
      expect.objectContaining({
        entityType: 'auth',
        action: 'login',
        actorName: 'Admin',
        email: 'admin@example.com',
      }),
    );
  });

  it('logs AUTH_LOGOUT after successful sign-out', async () => {
    (auth.handler as jest.Mock).mockResolvedValue(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    const req = createRequest('/api/auth/sign-out', {
      id: 'user-1',
      name: 'Admin',
      email: 'admin@example.com',
    });
    const res = createResponse();

    await controller.handleAuth(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(logActivity).toHaveBeenCalledWith(
      'user-1',
      ActivityType.AUTH_LOGOUT,
      'Logout berhasil: Admin',
      expect.objectContaining({
        entityType: 'auth',
        action: 'logout',
        actorName: 'Admin',
        email: 'admin@example.com',
      }),
    );
  });

  it('keeps auth response successful and warns when activity logging fails', async () => {
    const warn = jest.fn();
    (controller as any).logger = { warn };
    logActivity.mockRejectedValue(new Error('invalid enum value'));
    const payload = {
      user: { id: 'user-1', name: 'Admin', email: 'admin@example.com' },
    };
    (auth.handler as jest.Mock).mockResolvedValue(
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    const req = createRequest('/api/auth/sign-in/email');
    const res = createResponse();

    await controller.handleAuth(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(payload);
    expect(warn).toHaveBeenCalledWith(
      'Failed to write login activity log: invalid enum value',
    );
  });
});
