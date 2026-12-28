import { z } from 'zod';

const HTML_TAG_REGEX = /<[^>]*>/;

export const RegisterSchema = z.object({
  studentId: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'รหัสนักศึกษาต้องเป็นตัวเลข 10 หลัก'),
  displayName: z
    .string()
    .transform((val) => val.trim().replace(/\s+/g, ' '))
    .refine((val) => !HTML_TAG_REGEX.test(val) && !/[<>]/.test(val), {
      message: 'ชื่อแสดงผลต้องไม่มีแท็ก HTML',
    })
    .refine((val) => val.length >= 2 && val.length <= 40, {
      message: 'ชื่อแสดงผลต้องมีความยาว 2-40 ตัวอักษร',
    }),
  password: z.string().min(6, 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร').max(64),
});

export const LoginSchema = z.object({
  studentId: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'รหัสนักศึกษาต้องเป็นตัวเลข 10 หลัก'),
  password: z.string().min(6, 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร').max(64),
});

export interface UserRecord {
  id: string;
  studentId: string;
  displayName: string;
  cohort: string;
  passwordHash: string;
  lastActiveAt: string;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  studentId: string;
  displayName: string;
  cohort: string;
  lastActiveAt: string;
  createdAt: string;
}

export interface CommunityPlayerSummary {
  displayName: string;
  cohort: string;
  lastActiveAt: string;
}

export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;

export function deriveCohort(studentId: string): string {
  const prefix = studentId.slice(0, 2);
  return `CoE#${prefix}`;
}

export function toPublicUser(record: UserRecord): PublicUser {
  return {
    id: record.id,
    studentId: record.studentId,
    displayName: record.displayName,
    cohort: record.cohort,
    lastActiveAt: record.lastActiveAt,
    createdAt: record.createdAt,
  };
}
