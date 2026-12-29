import type { TechEmpireV1 } from '@1coe/shared';

export type TechEmpireErrorCode = TechEmpireV1.Failure['code'];

const HTTP_STATUS_BY_CODE: Record<TechEmpireErrorCode, number> = {
  INSUFFICIENT_RESOURCES: 400,
  TILE_OCCUPIED: 409,
  INSUFFICIENT_AP: 400,
  NOT_HOST: 403,
  TURN_EXPIRED: 409,
  DUPLICATE_ACTION: 409,
  INVALID_ACTION: 400,
  ROOM_FULL: 409,
  ROOM_ALREADY_STARTED: 409,
  ROOM_NOT_FOUND: 404,
  UNAUTHORIZED: 401,
  VERSION_MISMATCH: 400,
};

export class TechEmpireError extends Error {
  readonly code: TechEmpireErrorCode;
  readonly statusCode: number;
  readonly actionId?: string;

  constructor(code: TechEmpireErrorCode, message: string, actionId?: string) {
    super(message);
    this.name = 'TechEmpireError';
    this.code = code;
    this.statusCode = HTTP_STATUS_BY_CODE[code];
    this.actionId = actionId;
  }

  toFailure(): TechEmpireV1.Failure {
    const failure: TechEmpireV1.Failure = {
      code: this.code,
      message: this.message,
    };
    if (this.actionId) {
      failure.actionId = this.actionId;
    }
    return failure;
  }
}
