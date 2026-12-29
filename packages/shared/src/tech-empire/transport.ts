import { z } from 'zod';
import {
  BuildingType,
  Identity,
  Lobby,
  Position,
  RoomCode,
  RoomConfig,
  Snapshot,
  Trade,
  count,
  id,
  time,
} from './state.js';

export const socketPath = '/api/socket.io';
export const routes = {
  create: '/api/rooms',
  join: '/api/rooms/:roomCode/join',
  state: '/api/rooms/:roomId/state',
} as const;
export const CreateRoom = RoomConfig.extend({
  schemaVersion: z.literal(1),
  profile: Identity,
}).refine(
  (r) => (r.mode === 'singleplayer' ? r.maxPlayers === 1 : r.maxPlayers >= 2),
  'Invalid room capacity',
);
export const JoinRoom = z.object({ schemaVersion: z.literal(1), profile: Identity }).strict();
export const RoomParams = z.object({ roomCode: RoomCode }).strict();
export const State = z.union([Lobby, Snapshot]);
export const Session = z.object({ roomSessionToken: z.string().min(1), state: State }).strict();
export const SocketAuth = Session.pick({ roomSessionToken: true });
export type SocketAuth = z.infer<typeof SocketAuth>;
export const Resume = z
  .object({ schemaVersion: z.literal(1), roomId: id, lastSequence: count })
  .strict();
const base = z
  .object({ schemaVersion: z.literal(1), roomId: id, turnId: id, actionId: z.string().uuid() })
  .strict();
const empty = z.object({}).strict();
export const Action = z.discriminatedUnion('type', [
  base.extend({ type: z.literal('SET_READY'), payload: z.object({ ready: z.boolean() }).strict() }),
  base.extend({ type: z.literal('START_GAME'), payload: empty }),
  base.extend({
    type: z.literal('BUILD'),
    payload: Position.extend({ buildingType: BuildingType }),
  }),
  base.extend({ type: z.literal('RESEARCH'), payload: z.object({ techId: id }).strict() }),
  base.extend({ type: z.literal('PLACE_ORDER'), payload: Trade }),
  base.extend({ type: z.literal('END_TURN'), payload: empty }),
]);
export const Failure = z
  .object({
    code: z.enum([
      'INSUFFICIENT_RESOURCES',
      'TILE_OCCUPIED',
      'INSUFFICIENT_AP',
      'NOT_HOST',
      'TURN_EXPIRED',
      'DUPLICATE_ACTION',
      'INVALID_ACTION',
      'ROOM_FULL',
      'ROOM_ALREADY_STARTED',
      'ROOM_NOT_FOUND',
      'UNAUTHORIZED',
      'VERSION_MISMATCH',
    ]),
    message: z.string().min(1),
    actionId: z.string().uuid().optional(),
  })
  .strict();
const envelope = base
  .omit({ actionId: true })
  .extend({ eventId: id, sequence: count.min(1), timestamp: time });
export const Event = z
  .discriminatedUnion('type', [
    envelope.extend({ type: z.literal('LOBBY_UPDATED'), payload: Lobby }),
    envelope.extend({ type: z.literal('STATE_UPDATED'), payload: Snapshot }),
    envelope.extend({ type: z.literal('MATCH_FINISHED'), payload: Snapshot }),
  ])
  .refine(
    (e) =>
      e.sequence === e.payload.lastSequence &&
      e.roomId === e.payload.room.roomId &&
      (e.type === 'LOBBY_UPDATED'
        ? e.turnId === 'lobby' && e.payload.room.status === 'waiting'
        : e.turnId === e.payload.turn.turnId &&
          (e.type === 'MATCH_FINISHED') === (e.payload.room.status === 'finished')),
    'Inconsistent event header',
  );
export const Ack = z.discriminatedUnion('success', [
  z.object({ success: z.literal(true), actionId: z.string().uuid(), sequence: count }).strict(),
  z.object({ success: z.literal(false), error: Failure }).strict(),
]);
export type Action = z.infer<typeof Action>;
export type Event = z.infer<typeof Event>;
export type Ack = z.infer<typeof Ack>;
export type CreateRoom = z.infer<typeof CreateRoom>;
export type JoinRoom = z.infer<typeof JoinRoom>;
export type State = z.infer<typeof State>;
export type Session = z.infer<typeof Session>;
export type Resume = z.infer<typeof Resume>;
export type Failure = z.infer<typeof Failure>;
export interface ClientToServerEvents {
  'game:action': (action: Action, ack: (result: Ack) => void) => void;
  'room:resume': (request: Resume) => void;
}
export interface ServerToClientEvents {
  'game:event': (event: Event) => void;
  'room:state': (state: State) => void;
  'game:error': (error: Failure) => void;
}
