import { randomUUID } from 'node:crypto';
import type { LoginInput, PlayerProfile } from '@1coe/shared';

export class AuthService {
  login(input: LoginInput): PlayerProfile {
    return {
      id: randomUUID(),
      studentId: input.studentId,
      displayName: input.displayName,
      cohort: `CoE-${input.studentId.slice(0, 2)}`,
      createdAt: new Date().toISOString(),
    };
  }
}
