import { Socket } from 'socket.io';
import { auth } from '../../auth/auth';
import { AuthenticatedSocketUser } from './optimization-gateway.types';

/**
 * Reads Better Auth session data from the socket cookie header. Socket.IO does
 * not run through the HTTP auth middleware, so the cookie must be replayed.
 */
export async function getAuthenticatedUserFromSocket(
  client: Socket,
): Promise<AuthenticatedSocketUser | null> {
  const cookieHeader = client.handshake.headers.cookie;
  if (!cookieHeader) {
    return null;
  }

  const headers = new Headers();
  headers.set('cookie', cookieHeader);

  const session = await auth.api.getSession({ headers });
  if (!session?.user) {
    return null;
  }

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
  };
}
