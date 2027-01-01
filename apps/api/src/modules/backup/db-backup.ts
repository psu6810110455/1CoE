import { createHash, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import type { Pool } from 'pg';

export interface BackupTableSpec {
  readonly name: string;
  readonly columns: readonly string[];
  readonly jsonbColumns: readonly string[];
}

/**
 * All 10 PostgreSQL tables in strict Foreign-Key dependency order
 * (3 legacy tables + 7 Tech Empire V1 tables).
 */
export const BACKUP_TABLES: readonly BackupTableSpec[] = [
  {
    name: 'users',
    columns: [
      'id',
      'student_id',
      'display_name',
      'cohort',
      'password_hash',
      'last_active_at',
      'created_at',
    ],
    jsonbColumns: [],
  },
  {
    name: 'game_saves',
    columns: [
      'id',
      'user_id',
      'slot_name',
      'seed',
      'province',
      'age',
      'turn',
      'net_worth',
      'is_ended',
      'state_json',
      'updated_at',
    ],
    jsonbColumns: ['state_json'],
  },
  {
    name: 'memorials',
    columns: [
      'id',
      'user_id',
      'name',
      'age',
      'province',
      'net_worth',
      'seed',
      'ending_title',
      'playstyle',
      'created_at',
    ],
    jsonbColumns: [],
  },
  {
    name: 'rooms',
    columns: [
      'room_id',
      'room_code',
      'mode',
      'status',
      'host_player_id',
      'max_players',
      'turn_duration_sec',
      'max_turns',
      'current_turn_id',
      'current_turn_number',
      'turn_phase',
      'turn_ends_at',
      'seed',
      'market_json',
      'active_events_json',
      'awards_json',
      'created_at',
      'updated_at',
    ],
    jsonbColumns: ['market_json', 'active_events_json', 'awards_json'],
  },
  {
    name: 'room_players',
    columns: [
      'player_id',
      'room_id',
      'user_id',
      'session_token_hash',
      'session_expires_at',
      'display_name',
      'company_name',
      'specialization',
      'is_host',
      'is_ready',
      'ended_turn_number',
      'connection_status',
      'last_sequence',
      'ap_remaining',
      'ap_max',
      'score_json',
      'joined_at',
      'last_seen_at',
    ],
    jsonbColumns: ['score_json'],
  },
  {
    name: 'cities',
    columns: [
      'company_id',
      'room_id',
      'owner_player_id',
      'company_name',
      'stage',
      'resources_json',
      'map_json',
      'buildings_json',
      'employees_json',
      'research_json',
      'net_income_last_turn',
      'history_json',
      'updated_at',
    ],
    jsonbColumns: [
      'resources_json',
      'map_json',
      'buildings_json',
      'employees_json',
      'research_json',
      'history_json',
    ],
  },
  {
    name: 'room_actions',
    columns: [
      'id',
      'room_id',
      'player_id',
      'action_id',
      'turn_id',
      'action_type',
      'payload_hash',
      'payload_json',
      'result_sequence',
      'created_at',
    ],
    jsonbColumns: ['payload_json'],
  },
  {
    name: 'room_snapshots',
    columns: ['id', 'room_id', 'player_id', 'turn_number', 'sequence', 'state_json', 'created_at'],
    jsonbColumns: ['state_json'],
  },
  {
    name: 'market_orders',
    columns: [
      'order_id',
      'room_id',
      'player_id',
      'resource',
      'side',
      'unit_price',
      'quantity_total',
      'quantity_remaining',
      'status',
      'created_at',
    ],
    jsonbColumns: [],
  },
  {
    name: 'market_trades',
    columns: [
      'trade_id',
      'room_id',
      'buy_order_id',
      'sell_order_id',
      'buyer_player_id',
      'seller_player_id',
      'resource',
      'quantity',
      'unit_price',
      'total_amount',
      'created_at',
    ],
    jsonbColumns: [],
  },
] as const;

export const BACKUP_SCHEMA_VERSION = 1 as const;

export interface LogicalBackupPayload {
  schemaVersion: typeof BACKUP_SCHEMA_VERSION;
  createdAt: string;
  sourceSchema: string;
  rowCounts: Record<string, number>;
  tables: Record<string, Array<Record<string, unknown>>>;
}

export interface BackupManifest {
  schemaVersion: typeof BACKUP_SCHEMA_VERSION;
  createdAt: string;
  sourceSchema: string;
  archiveBytes: number;
  payloadBytes: number;
  archiveSha256: string;
  payloadSha256: string;
  rowCounts: Record<string, number>;
  totalRows: number;
}

export interface ExportBackupResult {
  archiveBuffer: Buffer;
  manifest: BackupManifest;
}

export interface RestoreBackupOptions {
  allowRestore: boolean;
  targetSchema?: string;
  truncateBeforeRestore?: boolean;
}

export interface RestoreBackupResult {
  targetSchema: string;
  restoredRowCounts: Record<string, number>;
  totalRows: number;
  archiveSha256: string;
  payloadSha256: string;
}

export type BackupIntegrityErrorCode =
  | 'INVALID_SCHEMA_NAME'
  | 'RESTORE_NOT_CONFIRMED'
  | 'CHECKSUM_MISMATCH'
  | 'INVALID_ARCHIVE'
  | 'UNSUPPORTED_SCHEMA_VERSION'
  | 'ROW_COUNT_MISMATCH';

export class BackupIntegrityError extends Error {
  readonly code: BackupIntegrityErrorCode;

  constructor(code: BackupIntegrityErrorCode, message: string) {
    super(message);
    this.name = 'BackupIntegrityError';
    this.code = code;
  }
}

const SAFE_PG_IDENTIFIER_RE = /^[a-z_][a-z0-9_]{0,62}$/;

export function assertSafeSchemaName(schemaName: string): string {
  if (!SAFE_PG_IDENTIFIER_RE.test(schemaName)) {
    throw new BackupIntegrityError(
      'INVALID_SCHEMA_NAME',
      `Unsafe PostgreSQL schema identifier rejected: "${schemaName}"`,
    );
  }
  return schemaName;
}

export function sha256Hex(data: Buffer | string): string {
  return createHash('sha256').update(data).digest('hex');
}

function timingSafeHexEqual(actualHex: string, expectedHex: string): boolean {
  if (typeof actualHex !== 'string' || typeof expectedHex !== 'string') {
    return false;
  }
  const actualBuf = Buffer.from(actualHex.toLowerCase(), 'utf8');
  const expectedBuf = Buffer.from(expectedHex.toLowerCase(), 'utf8');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return timingSafeEqual(actualBuf, expectedBuf);
}

/**
 * Exports all 10 application tables inside a single REPEATABLE READ READ ONLY
 * transaction so cross-table foreign keys and market/turn state stay strictly consistent.
 */
export async function exportLogicalBackup(
  pool: Pool,
  options?: { sourceSchema?: string },
): Promise<ExportBackupResult> {
  const sourceSchema = options?.sourceSchema
    ? assertSafeSchemaName(options.sourceSchema)
    : undefined;
  const client = await pool.connect();

  try {
    await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');

    let effectiveSchema = sourceSchema;
    if (sourceSchema) {
      await client.query(`SET LOCAL search_path TO "${sourceSchema}"`);
    } else {
      const schemaRes = await client.query<{ current_schema: string | null }>(
        'SELECT current_schema()',
      );
      effectiveSchema = schemaRes.rows[0]?.current_schema ?? 'public';
    }

    const tables: Record<string, Array<Record<string, unknown>>> = {};
    const rowCounts: Record<string, number> = {};
    let totalRows = 0;

    for (const spec of BACKUP_TABLES) {
      const colList = spec.columns.map((col) => `"${col}"`).join(', ');
      const res = await client.query<Record<string, unknown>>(
        `SELECT ${colList} FROM "${spec.name}"`,
      );
      tables[spec.name] = res.rows;
      rowCounts[spec.name] = res.rows.length;
      totalRows += res.rows.length;
    }

    await client.query('COMMIT');

    const createdAt = new Date().toISOString();
    const payload: LogicalBackupPayload = {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      createdAt,
      sourceSchema: effectiveSchema ?? 'public',
      rowCounts,
      tables,
    };

    const payloadJson = Buffer.from(JSON.stringify(payload), 'utf8');
    const archiveBuffer = gzipSync(payloadJson, { level: 9 });

    const manifest: BackupManifest = {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      createdAt,
      sourceSchema: payload.sourceSchema,
      archiveBytes: archiveBuffer.byteLength,
      payloadBytes: payloadJson.byteLength,
      archiveSha256: sha256Hex(archiveBuffer),
      payloadSha256: sha256Hex(payloadJson),
      rowCounts,
      totalRows,
    };

    return { archiveBuffer, manifest };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Verifies cryptographic SHA-256 integrity of BOTH the compressed archive and the
 * uncompressed payload plus strict structural & row-count invariants before any restore.
 */
export function verifyBackupIntegrity(
  archiveBuffer: Buffer,
  expectedManifest: BackupManifest,
): LogicalBackupPayload {
  if (expectedManifest.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    throw new BackupIntegrityError(
      'UNSUPPORTED_SCHEMA_VERSION',
      `Unsupported backup manifest schemaVersion: ${String(expectedManifest.schemaVersion)}`,
    );
  }

  const actualArchiveSha = sha256Hex(archiveBuffer);
  if (!timingSafeHexEqual(actualArchiveSha, expectedManifest.archiveSha256)) {
    throw new BackupIntegrityError(
      'CHECKSUM_MISMATCH',
      'Backup archive SHA-256 digest does not match manifest (file may be corrupted or tampered)',
    );
  }

  let payloadBuffer: Buffer;
  try {
    payloadBuffer = gunzipSync(archiveBuffer);
  } catch {
    throw new BackupIntegrityError('INVALID_ARCHIVE', 'Failed to gunzip backup archive');
  }

  const actualPayloadSha = sha256Hex(payloadBuffer);
  if (!timingSafeHexEqual(actualPayloadSha, expectedManifest.payloadSha256)) {
    throw new BackupIntegrityError(
      'CHECKSUM_MISMATCH',
      'Decompressed backup payload SHA-256 digest does not match manifest',
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(payloadBuffer.toString('utf8'));
  } catch {
    throw new BackupIntegrityError('INVALID_ARCHIVE', 'Backup payload is not valid JSON');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new BackupIntegrityError('INVALID_ARCHIVE', 'Backup payload must be a JSON object');
  }

  const payload = parsed as Partial<LogicalBackupPayload>;
  if (payload.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    throw new BackupIntegrityError(
      'UNSUPPORTED_SCHEMA_VERSION',
      `Unsupported backup payload schemaVersion: ${String(payload.schemaVersion)}`,
    );
  }
  if (!payload.tables || typeof payload.tables !== 'object') {
    throw new BackupIntegrityError('INVALID_ARCHIVE', 'Backup payload is missing tables map');
  }

  let verifiedTotal = 0;
  for (const spec of BACKUP_TABLES) {
    const rows = payload.tables[spec.name];
    if (!Array.isArray(rows)) {
      throw new BackupIntegrityError(
        'INVALID_ARCHIVE',
        `Backup payload is missing table array "${spec.name}"`,
      );
    }
    const expectedCount = expectedManifest.rowCounts[spec.name];
    if (typeof expectedCount !== 'number' || rows.length !== expectedCount) {
      throw new BackupIntegrityError(
        'ROW_COUNT_MISMATCH',
        `Row count mismatch for table "${spec.name}": expected ${String(expectedCount)}, found ${rows.length}`,
      );
    }
    verifiedTotal += rows.length;
  }

  if (verifiedTotal !== expectedManifest.totalRows) {
    throw new BackupIntegrityError(
      'ROW_COUNT_MISMATCH',
      `Total row count mismatch: expected ${expectedManifest.totalRows}, found ${verifiedTotal}`,
    );
  }

  return payload as LogicalBackupPayload;
}

/**
 * Atomically restores a verified logical backup inside a single SQL transaction.
 * Rejects tampered archives BEFORE opening a database connection.
 */
export async function restoreLogicalBackup(
  pool: Pool,
  archiveBuffer: Buffer,
  expectedManifest: BackupManifest,
  options: RestoreBackupOptions,
): Promise<RestoreBackupResult> {
  if (!options.allowRestore) {
    throw new BackupIntegrityError(
      'RESTORE_NOT_CONFIRMED',
      'Restore refused: explicit allowRestore=true safety flag is required',
    );
  }

  const targetSchema = options.targetSchema
    ? assertSafeSchemaName(options.targetSchema)
    : undefined;

  // Verify cryptographic checksums and structure BEFORE touching PostgreSQL.
  const payload = verifyBackupIntegrity(archiveBuffer, expectedManifest);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    let effectiveSchema = targetSchema;
    if (targetSchema) {
      await client.query(`SET LOCAL search_path TO "${targetSchema}"`);
    } else {
      const schemaRes = await client.query<{ current_schema: string | null }>(
        'SELECT current_schema()',
      );
      effectiveSchema = schemaRes.rows[0]?.current_schema ?? 'public';
    }

    if (options.truncateBeforeRestore) {
      const tableList = BACKUP_TABLES.map((t) => `"${t.name}"`).join(', ');
      await client.query(`TRUNCATE TABLE ${tableList} CASCADE`);
    }

    const restoredRowCounts: Record<string, number> = {};
    let totalRows = 0;

    for (const spec of BACKUP_TABLES) {
      const rows = payload.tables[spec.name] ?? [];
      const jsonbSet = new Set(spec.jsonbColumns);
      const colList = spec.columns.map((col) => `"${col}"`).join(', ');

      // Insert in bounded chunks to stay well below PostgreSQL's 65,535 parameter limit.
      const maxRowsPerChunk = Math.max(1, Math.floor(1000 / spec.columns.length));
      for (let offset = 0; offset < rows.length; offset += maxRowsPerChunk) {
        const chunk = rows.slice(offset, offset + maxRowsPerChunk);
        const values: unknown[] = [];
        const tuples: string[] = [];

        for (const row of chunk) {
          const placeholders: string[] = [];
          for (const col of spec.columns) {
            const rawValue = row[col] ?? null;
            if (jsonbSet.has(col)) {
              values.push(rawValue === null ? null : JSON.stringify(rawValue));
              placeholders.push(`$${values.length}::jsonb`);
            } else {
              values.push(rawValue);
              placeholders.push(`$${values.length}`);
            }
          }
          tuples.push(`(${placeholders.join(', ')})`);
        }

        await client.query(
          `INSERT INTO "${spec.name}" (${colList}) VALUES ${tuples.join(', ')}`,
          values,
        );
      }

      const countRes = await client.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM "${spec.name}"`,
      );
      const persistedCount = Number.parseInt(countRes.rows[0]?.cnt ?? '0', 10);
      restoredRowCounts[spec.name] = persistedCount;
      totalRows += persistedCount;
    }

    await client.query('COMMIT');

    return {
      targetSchema: effectiveSchema ?? 'public',
      restoredRowCounts,
      totalRows,
      archiveSha256: expectedManifest.archiveSha256,
      payloadSha256: expectedManifest.payloadSha256,
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export async function writeBackupBundle(
  outputDir: string,
  prefix: string,
  result: ExportBackupResult,
): Promise<{ archivePath: string; manifestPath: string }> {
  await mkdir(outputDir, { recursive: true });
  const archivePath = path.join(outputDir, `${prefix}.json.gz`);
  const manifestPath = path.join(outputDir, `${prefix}.manifest.json`);

  await writeFile(archivePath, result.archiveBuffer);
  await writeFile(manifestPath, `${JSON.stringify(result.manifest, null, 2)}\n`, 'utf8');

  return { archivePath, manifestPath };
}

export async function readBackupBundle(
  archivePath: string,
  manifestPath: string,
): Promise<{ archiveBuffer: Buffer; manifest: BackupManifest }> {
  const [archiveBuffer, manifestRaw] = await Promise.all([
    readFile(archivePath),
    readFile(manifestPath, 'utf8'),
  ]);
  const manifest = JSON.parse(manifestRaw) as BackupManifest;
  return { archiveBuffer, manifest };
}
