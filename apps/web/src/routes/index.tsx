import { createFileRoute, redirect } from '@tanstack/react-router';
import { serverGetSession } from '@/integrations/auth/auth-server';

export const Route = createFileRoute('/')({
  beforeLoad: async () => {
    const session = await serverGetSession();
    
    if (session) {
      throw redirect({
        to: '/dashboard',
      });
    } else {
      throw redirect({
        href: '/login',
      });
    }
  },
});
