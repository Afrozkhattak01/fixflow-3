import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { RequestStatus } from '../common/enums';
import { AuthUser } from '../common/http';
import { FIXFLOW_STORE, FixflowStore } from '../storage/store.interface';
import { FeedbackDto } from './requests.dto';
import { RequestAccessPolicy } from './request-access.policy';

@Injectable()
export class FeedbackService {
  constructor(
    @Inject(FIXFLOW_STORE) private readonly store: FixflowStore,
    private readonly policy: RequestAccessPolicy,
  ) {}

  submit(actor: AuthUser, requestId: number, dto: FeedbackDto) {
    return this.store.atomic(() => {
      const r = this.store.getById('requests', requestId);
      if (!r) throw new NotFoundException('Request not found');
      this.policy.assertOwner(actor, r);
      if (r.status !== RequestStatus.CLOSED) throw new ConflictException('Feedback is only accepted for CLOSED requests');
      if (this.store.find('feedback', (f) => f.requestId === requestId).length > 0) {
        throw new ConflictException('Feedback has already been submitted for this request');
      }
      if (r.resolvedByTechnicianId === null) throw new ConflictException('Request has no completing technician');
      return this.store.insert('feedback', {
        requestId, requesterId: actor.id,
        technicianId: r.resolvedByTechnicianId, // the technician who completed the final successful repair
        rating: dto.rating, comment: dto.comment ?? null, createdAt: new Date().toISOString(),
      });
    });
  }
}
