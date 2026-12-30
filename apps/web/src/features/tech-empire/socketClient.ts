import { TechEmpireV1 } from '@1coe/shared';
import { io, type Socket } from 'socket.io-client';
import { resolveSocketOrigin } from './roomClient';

export type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

export type TechEmpireSocket = Socket<
  TechEmpireV1.ServerToClientEvents,
  TechEmpireV1.ClientToServerEvents
>;

export interface SocketHandlers {
  onStatusChange: (status: ConnectionState) => void;
  onEvent: (event: TechEmpireV1.Event) => void;
  onState: (state: TechEmpireV1.State) => void;
  onError: (failure: TechEmpireV1.Failure) => void;
  onReconnectNeeded: () => void;
  onInitialConnect?: () => void;
}

const FAILURE_MESSAGES: Record<TechEmpireV1.Failure['code'], string> = {
  INSUFFICIENT_RESOURCES: 'ทรัพยากรหรือเงินทุนไม่เพียงพอ',
  TILE_OCCUPIED: 'ช่องแผนที่นี้มีอาคารตั้งอยู่แล้ว',
  INSUFFICIENT_AP: 'Action Points (AP) ไม่พอในเทิร์นนี้',
  NOT_HOST: 'เฉพาะ Host ของห้องเท่านั้นที่สั่งการนี้ได้',
  TURN_EXPIRED: 'เทิร์นนี้หมดเวลาแล้ว กรุณารอเทิร์นถัดไป',
  DUPLICATE_ACTION: 'คำสั่งนี้ถูกส่งซ้ำด้วยข้อมูลที่ต่างจากเดิม',
  INVALID_ACTION: 'คำสั่งไม่ถูกต้องตามสถานะปัจจุบันของห้อง',
  ROOM_FULL: 'ห้องเต็มแล้ว ไม่สามารถเข้าร่วมได้',
  ROOM_NOT_FOUND: 'ไม่พบห้องที่ระบุ กรุณาตรวจสอบรหัสห้อง 6 ตัว',
  ROOM_ALREADY_STARTED: 'ห้องนี้เริ่มเกมหรือจบเกมไปแล้ว ไม่สามารถเข้าใหม่ได้',
  UNAUTHORIZED: 'เซสชันห้องไม่ถูกต้องหรือหมดอายุ กรุณาเข้าห้องใหม่อีกครั้ง',
  VERSION_MISMATCH: 'เวอร์ชันสัญญาข้อมูลไม่ตรงกับเซิร์ฟเวอร์',
};

export function formatFailureMessage(failure: TechEmpireV1.Failure): string {
  const th = FAILURE_MESSAGES[failure.code];
  return th ? `${th} (${failure.code})` : `${failure.message} (${failure.code})`;
}

export function generateActionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // RFC4122 v4 fallback
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

let activeSocket: TechEmpireSocket | null = null;

export function connectRoomSocket(
  roomSessionToken: string,
  handlers: SocketHandlers,
): TechEmpireSocket {
  disconnectRoomSocket();
  handlers.onStatusChange('connecting');

  const origin = resolveSocketOrigin();
  const auth = TechEmpireV1.SocketAuth.parse({ roomSessionToken });
  let hasConnectedOnce = false;

  const socket: TechEmpireSocket = origin
    ? io(origin, {
        path: TechEmpireV1.socketPath,
        auth,
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 1000,
      })
    : io({
        path: TechEmpireV1.socketPath,
        auth,
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 1000,
      });

  socket.on('connect', () => {
    handlers.onStatusChange('connected');
    if (hasConnectedOnce) {
      handlers.onReconnectNeeded();
    } else {
      handlers.onInitialConnect?.();
    }
    hasConnectedOnce = true;
  });

  socket.on('disconnect', () => {
    handlers.onStatusChange('reconnecting');
  });

  socket.on('connect_error', (err) => {
    handlers.onStatusChange('reconnecting');
    const msg = err.message || '';
    const isAuthErr = /unauth|token|session|forbidden|401|403/i.test(msg);
    handlers.onError({
      code: isAuthErr ? 'UNAUTHORIZED' : 'INVALID_ACTION',
      message: isAuthErr
        ? msg || 'เซสชันห้องไม่ถูกต้องหรือหมดอายุ'
        : `การเชื่อมต่อขัดข้องชั่วคราว กำลังพยายามต่อใหม่ (${msg || 'network error'})`,
    });
  });

  socket.on('game:event', (rawEvent) => {
    const parsed = TechEmpireV1.Event.safeParse(rawEvent);
    if (parsed.success) {
      handlers.onEvent(parsed.data);
    }
  });

  socket.on('room:state', (rawState) => {
    const parsed = TechEmpireV1.State.safeParse(rawState);
    if (parsed.success) {
      handlers.onState(parsed.data);
    }
  });

  socket.on('game:error', (rawFailure) => {
    const parsed = TechEmpireV1.Failure.safeParse(rawFailure);
    if (parsed.success) {
      handlers.onError(parsed.data);
    }
  });

  activeSocket = socket;
  return socket;
}

export function disconnectRoomSocket(): void {
  if (activeSocket) {
    activeSocket.removeAllListeners();
    activeSocket.disconnect();
    activeSocket = null;
  }
}

export function emitRoomResume(request: TechEmpireV1.Resume): void {
  if (!activeSocket || !activeSocket.connected) return;
  const validated = TechEmpireV1.Resume.parse(request);
  activeSocket.emit('room:resume', validated);
}

export function emitGameAction(
  action: TechEmpireV1.Action,
  timeoutMs = 8000,
): Promise<TechEmpireV1.Ack> {
  return new Promise((resolve) => {
    if (!activeSocket || !activeSocket.connected) {
      resolve({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'ยังไม่ได้เชื่อมต่อกับเซิร์ฟเวอร์ห้อง (Socket disconnected)',
          actionId: action.actionId,
        },
      });
      return;
    }

    const validated = TechEmpireV1.Action.parse(action);
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({
        success: false,
        error: {
          code: 'TURN_EXPIRED',
          message: 'เซิร์ฟเวอร์ไม่ตอบรับคำสั่งภายในเวลาที่กำหนด',
          actionId: validated.actionId,
        },
      });
    }, timeoutMs);

    activeSocket.emit('game:action', validated, (rawAck) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      const parsed = TechEmpireV1.Ack.safeParse(rawAck);
      if (parsed.success) {
        resolve(parsed.data);
      } else {
        resolve({
          success: false,
          error: {
            code: 'INVALID_ACTION',
            message: 'รูปแบบการตอบกลับ Ack ไม่ตรงสัญญา TechEmpireV1',
            actionId: validated.actionId,
          },
        });
      }
    });
  });
}
