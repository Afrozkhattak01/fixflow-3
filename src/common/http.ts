import { Request } from 'express';
import { Role } from './enums';

export interface AuthUser {
  id: number;
  email: string;
  role: Role;
}
export interface AppRequest extends Request {
  requestId: string;
  user?: AuthUser;
}
