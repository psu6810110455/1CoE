import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import type { CommunityPlayerSummary, UserRecord } from './auth.schema.js';

export interface UserRepository {
  findByStudentId(studentId: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  create(input: {
    studentId: string;
    displayName: string;
    cohort: string;
    passwordHash: string;
  }): Promise<UserRecord>;
  touchActive(id: string): Promise<void>;
  getCommunitySummary(limit?: number): Promise<{
    totalUsers: number;
    recentPlayers: CommunityPlayerSummary[];
  }>;
}

export class MemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, UserRecord>();

  async findByStudentId(studentId: string): Promise<UserRecord | null> {
    for (const user of this.users.values()) {
      if (user.studentId === studentId) return user;
    }
    return null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    return this.users.get(id) ?? null;
  }

  async create(input: {
    studentId: string;
    displayName: string;
    cohort: string;
    passwordHash: string;
  }): Promise<UserRecord> {
    const now = new Date().toISOString();
    const record: UserRecord = {
      id: randomUUID(),
      studentId: input.studentId,
      displayName: input.displayName,
      cohort: input.cohort,
      passwordHash: input.passwordHash,
      lastActiveAt: now,
      createdAt: now,
    };
    this.users.set(record.id, record);
    return record;
  }

  async touchActive(id: string): Promise<void> {
    const user = this.users.get(id);
    if (user) {
      user.lastActiveAt = new Date().toISOString();
    }
  }

  async getCommunitySummary(limit = 12): Promise<{
    totalUsers: number;
    recentPlayers: CommunityPlayerSummary[];
  }> {
    const all = Array.from(this.users.values()).sort((a, b) =>
      b.lastActiveAt.localeCompare(a.lastActiveAt),
    );
    return {
      totalUsers: all.length,
      recentPlayers: all.slice(0, limit).map((u) => ({
        displayName: u.displayName,
        cohort: u.cohort,
        lastActiveAt: u.lastActiveAt,
      })),
    };
  }
}

export class PostgresUserRepository implements UserRepository {
  constructor(private readonly db: Pool) {}

  async findByStudentId(studentId: string): Promise<UserRecord | null> {
    const res = await this.db.query<{
      id: string;
      student_id: string;
      display_name: string;
      cohort: string;
      password_hash: string;
      last_active_at: Date;
      created_at: Date;
    }>(
      `SELECT id, student_id, display_name, cohort, password_hash, last_active_at, created_at
       FROM users WHERE student_id = $1 LIMIT 1`,
      [studentId],
    );
    const row = res.rows[0];
    if (!row) return null;
    return {
      id: row.id,
      studentId: row.student_id,
      displayName: row.display_name,
      cohort: row.cohort,
      passwordHash: row.password_hash,
      lastActiveAt: row.last_active_at.toISOString(),
      createdAt: row.created_at.toISOString(),
    };
  }

  async findById(id: string): Promise<UserRecord | null> {
    const res = await this.db.query<{
      id: string;
      student_id: string;
      display_name: string;
      cohort: string;
      password_hash: string;
      last_active_at: Date;
      created_at: Date;
    }>(
      `SELECT id, student_id, display_name, cohort, password_hash, last_active_at, created_at
       FROM users WHERE id = $1 LIMIT 1`,
      [id],
    );
    const row = res.rows[0];
    if (!row) return null;
    return {
      id: row.id,
      studentId: row.student_id,
      displayName: row.display_name,
      cohort: row.cohort,
      passwordHash: row.password_hash,
      lastActiveAt: row.last_active_at.toISOString(),
      createdAt: row.created_at.toISOString(),
    };
  }

  async create(input: {
    studentId: string;
    displayName: string;
    cohort: string;
    passwordHash: string;
  }): Promise<UserRecord> {
    const id = randomUUID();
    const res = await this.db.query<{ last_active_at: Date; created_at: Date }>(
      `INSERT INTO users (id, student_id, display_name, cohort, password_hash)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING last_active_at, created_at`,
      [id, input.studentId, input.displayName, input.cohort, input.passwordHash],
    );
    const row = res.rows[0];
    const now = new Date().toISOString();
    return {
      id,
      studentId: input.studentId,
      displayName: input.displayName,
      cohort: input.cohort,
      passwordHash: input.passwordHash,
      lastActiveAt: row?.last_active_at.toISOString() ?? now,
      createdAt: row?.created_at.toISOString() ?? now,
    };
  }

  async touchActive(id: string): Promise<void> {
    await this.db.query(`UPDATE users SET last_active_at = NOW() WHERE id = $1`, [id]);
  }

  async getCommunitySummary(limit = 12): Promise<{
    totalUsers: number;
    recentPlayers: CommunityPlayerSummary[];
  }> {
    const [countRes, recentRes] = await Promise.all([
      this.db.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM users`),
      this.db.query<{ display_name: string; cohort: string; last_active_at: Date }>(
        `SELECT display_name, cohort, last_active_at
         FROM users
         ORDER BY last_active_at DESC
         LIMIT $1`,
        [limit],
      ),
    ]);

    return {
      totalUsers: Number(countRes.rows[0]?.count ?? 0),
      recentPlayers: recentRes.rows.map((r) => ({
        displayName: r.display_name,
        cohort: r.cohort,
        lastActiveAt: r.last_active_at.toISOString(),
      })),
    };
  }
}

export function createUserRepository(
  storageMode: 'memory' | 'firestore' | 'postgres',
  pgPool?: Pool,
): UserRepository {
  if (storageMode === 'postgres' && pgPool) {
    return new PostgresUserRepository(pgPool);
  }
  return new MemoryUserRepository();
}
