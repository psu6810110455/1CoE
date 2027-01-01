/**
 * 1CoE PostgreSQL Logical Backup, SHA-256 Integrity Verify & Disaster Recovery CLI (571 / AG-2)
 *
 * Safety defaults:
 * - Reads BACKUP_DATABASE_URL (or TEST_DATABASE_URL) — never silently reads DATABASE_URL
 *   unless --use-database-url is explicitly passed.
 * - Restore refuses to run unless --confirm-restore is explicitly passed.
 * - Never prints connection strings, passwords, or tokens.
 *
 * Usage:
 *   BACKUP_DATABASE_URL=... npx tsx apps/api/scripts/db-backup-cli.ts backup --out ./backups --prefix tech-empire
 *   npx tsx apps/api/scripts/db-backup-cli.ts verify --archive ./backups/tech-empire.json.gz --manifest ./backups/tech-empire.manifest.json
 *   BACKUP_DATABASE_URL=... npx tsx apps/api/scripts/db-backup-cli.ts restore --archive ./backups/tech-empire.json.gz --manifest ./backups/tech-empire.manifest.json --schema te_restore_check --confirm-restore
 */
import { Pool } from 'pg';
import {
  exportLogicalBackup,
  readBackupBundle,
  restoreLogicalBackup,
  verifyBackupIntegrity,
  writeBackupBundle,
} from '../src/modules/backup/db-backup.js';

function getArg(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx === -1 || idx + 1 >= args.length) return undefined;
  return args[idx + 1];
}

function hasFlag(args: string[], flag: string): boolean {
  return args.includes(flag);
}

function resolveDatabaseUrl(args: string[]): string {
  const candidate =
    process.env.BACKUP_DATABASE_URL?.trim() ||
    process.env.TEST_DATABASE_URL?.trim() ||
    (hasFlag(args, '--use-database-url') ? process.env.DATABASE_URL?.trim() : undefined);

  if (!candidate) {
    throw new Error(
      'Missing database URL: set BACKUP_DATABASE_URL (or TEST_DATABASE_URL), or pass --use-database-url explicitly.',
    );
  }
  return candidate;
}

function createCliPool(connectionString: string): Pool {
  const requiresSsl =
    connectionString.includes('neon.tech') ||
    connectionString.includes('sslmode=require') ||
    connectionString.includes('render.com');

  return new Pool({
    connectionString,
    max: 2,
    connectionTimeoutMillis: 10000,
    ssl: requiresSsl ? { rejectUnauthorized: false } : undefined,
  });
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);

  if (!command || command === '--help' || command === '-h') {
    console.log(
      JSON.stringify(
        {
          usage: [
            'backup --out <dir> [--prefix <name>] [--schema <schema>]',
            'verify --archive <file.json.gz> --manifest <file.manifest.json>',
            'restore --archive <file.json.gz> --manifest <file.manifest.json> --confirm-restore [--schema <schema>] [--truncate]',
          ],
        },
        null,
        2,
      ),
    );
    return;
  }

  if (command === 'verify') {
    const archivePath = getArg(args, '--archive');
    const manifestPath = getArg(args, '--manifest');
    if (!archivePath || !manifestPath) {
      throw new Error('verify requires --archive <path> and --manifest <path>');
    }
    const { archiveBuffer, manifest } = await readBackupBundle(archivePath, manifestPath);
    const verified = verifyBackupIntegrity(archiveBuffer, manifest);
    console.log(
      JSON.stringify(
        {
          status: 'VERIFIED',
          createdAt: verified.createdAt,
          sourceSchema: verified.sourceSchema,
          archiveSha256: manifest.archiveSha256,
          payloadSha256: manifest.payloadSha256,
          totalRows: manifest.totalRows,
          rowCounts: manifest.rowCounts,
        },
        null,
        2,
      ),
    );
    return;
  }

  const connectionString = resolveDatabaseUrl(args);
  const pool = createCliPool(connectionString);

  try {
    if (command === 'backup') {
      const outDir = getArg(args, '--out') ?? './backups';
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const prefix = getArg(args, '--prefix') ?? `1coe-backup-${timestamp}`;
      const sourceSchema = getArg(args, '--schema');

      const started = Date.now();
      const exported = await exportLogicalBackup(pool, { sourceSchema });
      const { archivePath, manifestPath } = await writeBackupBundle(outDir, prefix, exported);

      console.log(
        JSON.stringify(
          {
            status: 'BACKUP_CREATED',
            archivePath,
            manifestPath,
            archiveBytes: exported.manifest.archiveBytes,
            archiveSha256: exported.manifest.archiveSha256,
            totalRows: exported.manifest.totalRows,
            rowCounts: exported.manifest.rowCounts,
            elapsedMs: Date.now() - started,
          },
          null,
          2,
        ),
      );
      return;
    }

    if (command === 'restore') {
      const archivePath = getArg(args, '--archive');
      const manifestPath = getArg(args, '--manifest');
      if (!archivePath || !manifestPath) {
        throw new Error('restore requires --archive <path> and --manifest <path>');
      }
      const allowRestore = hasFlag(args, '--confirm-restore');
      const targetSchema = getArg(args, '--schema');
      const truncateBeforeRestore = hasFlag(args, '--truncate');

      const started = Date.now();
      const { archiveBuffer, manifest } = await readBackupBundle(archivePath, manifestPath);
      const restored = await restoreLogicalBackup(pool, archiveBuffer, manifest, {
        allowRestore,
        targetSchema,
        truncateBeforeRestore,
      });

      console.log(
        JSON.stringify(
          {
            status: 'RESTORE_COMPLETED',
            targetSchema: restored.targetSchema,
            archiveSha256: restored.archiveSha256,
            totalRows: restored.totalRows,
            restoredRowCounts: restored.restoredRowCounts,
            elapsedMs: Date.now() - started,
          },
          null,
          2,
        ),
      );
      return;
    }

    throw new Error(`Unknown command "${command}". Expected: backup | verify | restore`);
  } finally {
    await pool.end();
  }
}

main().catch((err: unknown) => {
  console.error(
    JSON.stringify({
      status: 'ERROR',
      message: err instanceof Error ? err.message : 'Unknown error',
    }),
  );
  process.exit(1);
});
