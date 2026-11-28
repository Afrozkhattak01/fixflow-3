import { ForbiddenException, Injectable } from '@nestjs/common';
import { Role } from '../common/enums';
import { AuthUser } from '../common/http';
import { RequestRecord } from '../storage/store.interface';

/**
 * Dedicated authorization component: record-level (ownership / assignment) rules.
 * A valid role alone never grants access to someone else's record.
 */
@Injectable()
export class RequestAccessPolicy {
  canView(user: AuthUser, r: RequestRecord): boolean {
    switch (user.role) {
      case Role.DISPATCHER: return true;
      case Role.REQUESTER: return r.requesterId === user.id;
      case Role.TECHNICIAN: return r.assignedTechnicianId === user.id;
      default: return false;
    }
  }
  assertCanView(user: AuthUser, r: RequestRecord): void {
    if (!this.canView(user, r)) throw new ForbiddenException('You do not have access to this request');
  }
  assertOwner(user: AuthUser, r: RequestRecord): void {
    if (user.role !== Role.REQUESTER || r.requesterId !== user.id) {
      throw new ForbiddenException('Only the requester who owns this request can do this');
    }
  }
  assertAssignedTechnician(user: AuthUser, r: RequestRecord): void {
    if (user.role !== Role.TECHNICIAN || r.assignedTechnicianId !== user.id) {
      throw new ForbiddenException('Only the technician assigned to this request can do this');
    }
  }
}
