import { CurrentUserType } from '../auth/decorators/current-user.decorator';

declare global {
  namespace Express {
    interface Request {
      user?: CurrentUserType;
      session?: {
        user: CurrentUserType;
        session: {
          id: string;
          userId: string;
          token: string;
          expiresAt: Date;
        };
      };
    }
  }
}

export {};
