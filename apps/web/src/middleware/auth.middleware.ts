import { createMiddleware } from '@tanstack/react-start';
import { serverGetSession } from '@/integrations/auth/auth-server';

/**
 * Authentication Middleware
 * 
 * Validates session on server-side and passes user context to routes
 */
export const authMiddleware = createMiddleware({ type: 'function' })
  .server(async ({ next }) => {
    const session = await serverGetSession();
    
    return next({
      context: {
        user: session?.user ?? null,
        session: session?.session ?? null,
        isAuthenticated: !!session?.user,
      },
    });
  });

/**
 * Protected Route Middleware
 * Throws error if user is not authenticated
 * Use with beforeLoad in route configuration
 */
export const protectedMiddleware = createMiddleware({ type: 'function' })
  .server(async ({ next }) => {
    const session = await serverGetSession();
    
    if (!session) {
      throw new Error('Unauthorized');
    }
    
    return next({
      context: {
        user: session.user,
        session: session.session,
        isAuthenticated: true,
      },
    });
  });
