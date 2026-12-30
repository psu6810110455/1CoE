import { type ApiResponse, TechEmpireV1 } from '@1coe/shared';
import { getAuthToken } from '../../lib/api-client';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
const ROOM_SESSION_KEY = '1coe_tech_empire_room_session';

export interface StoredRoomSession {
  roomId: string;
  roomCode: string;
  roomSessionToken: string;
}

export class RoomApiError extends Error {
  readonly code?: string;
  readonly status: number;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'RoomApiError';
    this.status = status;
    this.code = code;
  }
}

export function getStoredRoomSession(): StoredRoomSession | null {
  try {
    const raw = sessionStorage.getItem(ROOM_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredRoomSession>;
    if (parsed.roomId && parsed.roomCode && parsed.roomSessionToken) {
      return {
        roomId: parsed.roomId,
        roomCode: parsed.roomCode,
        roomSessionToken: parsed.roomSessionToken,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStoredRoomSession(session: StoredRoomSession): void {
  try {
    sessionStorage.setItem(ROOM_SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
}

export function clearStoredRoomSession(): void {
  try {
    sessionStorage.removeItem(ROOM_SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

async function parseApiEnvelope<T>(response: Response): Promise<T> {
  let payload: ApiResponse<T> | null = null;
  try {
    payload = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new RoomApiError(`เซิร์ฟเวอร์ตอบกลับไม่ถูกต้อง (HTTP ${response.status})`, response.status);
  }

  if (!response.ok || !payload.success) {
    const code = payload && !payload.success ? payload.error.code : undefined;
    const message =
      payload && !payload.success ? payload.error.message : `HTTP ${response.status}`;
    throw new RoomApiError(message, response.status, code);
  }
  return payload.data;
}

export async function createRoomApi(
  input: TechEmpireV1.CreateRoom,
): Promise<TechEmpireV1.Session> {
  const validatedInput = TechEmpireV1.CreateRoom.parse(input);
  const authToken = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const response = await fetch(`${API_BASE}/rooms`, {
    method: 'POST',
    headers,
    body: JSON.stringify(validatedInput),
  });

  const data = await parseApiEnvelope<unknown>(response);
  return TechEmpireV1.Session.parse(data);
}

export async function joinRoomApi(
  roomCode: string,
  input: TechEmpireV1.JoinRoom,
): Promise<TechEmpireV1.Session> {
  const normalizedCode = TechEmpireV1.RoomCode.parse(roomCode.trim().toUpperCase());
  const validatedInput = TechEmpireV1.JoinRoom.parse(input);
  const authToken = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const response = await fetch(`${API_BASE}/rooms/${encodeURIComponent(normalizedCode)}/join`, {
    method: 'POST',
    headers,
    body: JSON.stringify(validatedInput),
  });

  const data = await parseApiEnvelope<unknown>(response);
  return TechEmpireV1.Session.parse(data);
}

export async function fetchRoomStateApi(
  roomId: string,
  roomSessionToken: string,
): Promise<TechEmpireV1.State> {
  // Always use roomSessionToken (never 1coe_auth_token) per M2 contract
  const response = await fetch(`${API_BASE}/rooms/${encodeURIComponent(roomId)}/state`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${roomSessionToken}`,
    },
  });

  const data = await parseApiEnvelope<unknown>(response);
  return TechEmpireV1.State.parse(data);
}

export function resolveSocketOrigin(): string | undefined {
  const apiBase = import.meta.env.VITE_API_BASE_URL;
  if (apiBase && /^https?:\/\//i.test(apiBase)) {
    try {
      return new URL(apiBase).origin;
    } catch {
      return undefined;
    }
  }
  return undefined;
}
