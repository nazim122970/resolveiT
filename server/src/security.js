import bcrypt from 'bcryptjs';
import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email().max(254).transform(v=>v.toLowerCase()),
  password: z.string().min(1).max(200)
});
export const ticketSchema = z.object({
  title: z.string().trim().min(3).max(160),
  category: z.enum(['Hardware','Network','Software','Printer','Other']),
  priority: z.enum(['Low','Medium','High']),
  location: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(5000)
});
export const commentSchema = z.object({ body: z.string().trim().min(1).max(2000) });
export const statusSchema = z.object({ status: z.enum(['Open','In Progress','Solved']) });
export const assignmentSchema = z.object({ technicianId: z.number().int().positive().nullable() });
export const assetSchema = z.object({
  name: z.string().trim().min(2).max(160),
  type: z.string().trim().min(2).max(80),
  location: z.string().trim().min(2).max(120),
  status: z.enum(['Active','Faulty','Under repair','Retired']).default('Active')
});
export const userSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().email().max(254).transform(v=>v.toLowerCase()),
  password: z.string().min(10).max(200),
  role: z.enum(['technician'])
});
export const hashPassword = password => bcrypt.hash(password, 12);
export const verifyPassword = (password, hash) => bcrypt.compare(password, hash);
