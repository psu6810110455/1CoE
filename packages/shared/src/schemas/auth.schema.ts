import { z } from 'zod';

export const RegisterSchema = z.object({
  studentId: z.string().regex(/^\d{10}$/, 'Student ID must be 10 digits'),
  displayName: z.string().min(2).max(40),
  password: z.string().min(6).max(64),
});

export const LoginSchema = z.object({
  studentId: z.string().regex(/^\d{10}$/, 'Student ID must be 10 digits'),
  password: z.string().min(6).max(64),
});

export const PlayerProfileSchema = z.object({
  id: z.string().uuid(),
  studentId: z.string(),
  displayName: z.string(),
  cohort: z.string(),
  lastActiveAt: z.string().datetime(),
  createdAt: z.string().datetime(),
});

export interface AuthSessionResponse {
  token: string;
  user: PlayerProfile;
}

export interface CommunityPlayerSummary {
  displayName: string;
  cohort: string;
  lastActiveAt: string;
}

export interface CommunityPlayersResponse {
  totalUsers: number;
  recentPlayers: CommunityPlayerSummary[];
}

export interface GameSaveSummary {
  id: string;
  slotName: string;
  seed: string;
  province: string;
  age: number;
  turn: number;
  netWorth: number;
  isEnded: boolean;
  updatedAt: string;
}

export interface GameSaveRecord extends GameSaveSummary {
  userId: string;
  stateJson: Record<string, unknown>;
}

export interface HealthStatusResponse {
  status: 'ok' | 'degraded';
  service: string;
  hybridCloud?: {
    apiProvider: string;
    dbProvider: string;
    storageMode: string;
    dbStatus: string;
  };
  uptimeSeconds?: number;
}

export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type PlayerProfile = z.infer<typeof PlayerProfileSchema>;
