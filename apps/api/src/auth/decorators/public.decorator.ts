import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Marks a route or controller as public (no authentication required)
 * Use only for auth endpoints like login, register, etc.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
