// lib/prisma.ts - Prisma Client singleton
//
// Additive ORM access layer. This does NOT replace the existing `pg` pool
// (lib/db.ts) — all current raw-SQL code keeps working unchanged. Import this
// `prisma` instance in NEW code when you want type-safe ORM queries.
//
// Connects via DATABASE_URL from .env. The global caching guards against
// exhausting database connections during Next.js dev hot-reloads.
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export default prisma;
