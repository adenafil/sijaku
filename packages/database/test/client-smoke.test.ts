import { expect, test } from 'bun:test';
import { Prisma, PrismaClient, createPrismaClient, getPrisma, prisma } from '../src';

test('@sijaku/database exposes the Prisma boundary API', () => {
  expect(typeof createPrismaClient).toBe('function');
  expect(typeof getPrisma).toBe('function');
  expect(typeof PrismaClient).toBe('function');
  expect(typeof Prisma).toBe('object');
  expect(prisma).toBeDefined();
});
