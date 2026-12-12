import { execSync } from 'node:child_process';
import path from 'node:path';
import { afterAll, beforeAll } from 'vitest';
import { prisma } from '../src/lib/prisma';

process.env.DATABASE_URL = 'file:./test.db';
process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test-jwt-secret';

const backendRoot = path.resolve(__dirname, '..');

const globalForTestSetup = globalThis as unknown as {
  __prismaTestDbMigrated?: boolean;
};

export async function resetDatabase(): Promise<void> {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}

beforeAll(async () => {
  if (!globalForTestSetup.__prismaTestDbMigrated) {
    execSync('npx prisma migrate deploy', {
      cwd: backendRoot,
      stdio: 'pipe',
      env: {
        ...process.env,
        DATABASE_URL: 'file:./test.db',
      },
    });
    globalForTestSetup.__prismaTestDbMigrated = true;
  }

  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});
