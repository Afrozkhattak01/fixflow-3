import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { Role } from '../common/enums';
import { FIXFLOW_STORE, FixflowStore, UserRecord } from '../storage/store.interface';

export type PublicUser = Omit<UserRecord, 'passwordHash'>;

@Injectable()
export class UsersService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixflowStore) {}

  /** Never expose the password hash. */
  toPublic(u: UserRecord): PublicUser {
    const { passwordHash: _omit, ...rest } = u;
    return rest;
  }

  findById(id: number): UserRecord | undefined {
    return this.store.getById('users', id);
  }
  findByEmail(email: string): UserRecord | undefined {
    const e = email.trim().toLowerCase();
    return this.store.find('users', (u) => u.email === e)[0];
  }
  findTechnician(id: number): UserRecord | undefined {
    const u = this.findById(id);
    return u && u.role === Role.TECHNICIAN ? u : undefined;
  }
  listTechnicians(): UserRecord[] {
    return this.store.find('users', (u) => u.role === Role.TECHNICIAN);
  }

  /** Public registration path: the role is hard-wired to REQUESTER. */
  createRequester(fullName: string, email: string, passwordHash: string): UserRecord {
    return this.createUser(fullName, email, passwordHash, Role.REQUESTER, []);
  }

  /** Used by the seeder only (no HTTP route reaches this with a privileged role). */
  createUser(fullName: string, email: string, passwordHash: string, role: Role, categoryIds: number[]): UserRecord {
    const normalized = email.trim().toLowerCase();
    return this.store.atomic(() => {
      if (this.findByEmail(normalized)) throw new ConflictException('Email is already registered');
      return this.store.insert('users', {
        fullName, email: normalized, passwordHash, role, categoryIds, createdAt: new Date().toISOString(),
      });
    });
  }
}
