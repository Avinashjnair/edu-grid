import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const logFile = path.join(process.cwd(), 'query_perf.log');

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: [
      { level: 'query', emit: 'event' },
      { level: 'error', emit: 'stdout' },
      { level: 'warn', emit: 'stdout' },
    ],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = db;
}

// Log query execution time to file
if (process.env.NODE_ENV === 'development') {
  (db as any).$on('query', (e: any) => {
    const logMessage = `[${new Date().toISOString()}] Query: ${e.query} | Duration: ${e.duration}ms\n`;
    fs.appendFileSync(logFile, logMessage);
  });
}
