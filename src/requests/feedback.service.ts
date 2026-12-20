import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { RequestStatus } from '../common/enums';
import { AuthUser } from '../common/http';
import { FeedbackEntity } from '../database/entities/feedback.entity';
import { RequestEntity } from '../database/entities/request.entity';
import { FeedbackDto } from './requests.dto';
import { RequestAccessPolicy } from './request-access.policy';

@Injectable()
export class FeedbackService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly policy: RequestAccessPolicy,
  ) {}

  async submit(actor: AuthUser, requestId: number, dto: FeedbackDto): Promise<FeedbackEntity> {
    try {
      return await this.dataSource.transaction(async (manager) => {
        const r = await manager
          .createQueryBuilder(RequestEntity, 'r')
          .setLock('pessimistic_write')
          .where('r.id = :id', { id: requestId })
          .getOne();

        if (!r) throw new NotFoundException('Request not found');
        this.policy.assertOwner(actor, r);

        if (r.status !== RequestStatus.CLOSED) {
          throw new ConflictException('Feedback is only accepted for CLOSED requests');
        }

        const existing = await manager.findOne(FeedbackEntity, { where: { requestId } });
        if (existing) {
          throw new ConflictException('Feedback has already been submitted for this request');
        }

        if (r.resolvedByTechnicianId === null) {
          throw new ConflictException('Request has no completing technician');
        }

        const feedback = manager.create(FeedbackEntity, {
          requestId,
          requesterId: actor.id,
          technicianId: r.resolvedByTechnicianId, // the technician who completed the final successful repair
          rating: dto.rating,
          comment: dto.comment ?? null,
        });

        return manager.save(FeedbackEntity, feedback);
      });
    } catch (error: unknown) {
      const pgErr = error as { code?: string };
      if (pgErr?.code === '23505') {
        throw new ConflictException('Feedback has already been submitted for this request');
      }
      throw error;
    }
  }
}
