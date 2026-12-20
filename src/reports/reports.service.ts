import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MAX_TECHNICIAN_JOBS, RequestStatus, Role, isWorkloadStatus } from '../common/enums';
import { AuthUser } from '../common/http';
import { CategoryEntity } from '../database/entities/category.entity';
import { FeedbackEntity } from '../database/entities/feedback.entity';
import { RequestEntity } from '../database/entities/request.entity';
import { UserEntity } from '../database/entities/user.entity';

const emptyCounts = () =>
  Object.fromEntries(Object.values(RequestStatus).map((s) => [s, 0])) as Record<RequestStatus, number>;

const toStatusCounts = (rows: Array<{ status: RequestStatus; count: string }>) => {
  const counts = emptyCounts();
  let total = 0;
  for (const row of rows) {
    const n = Number(row.count);
    counts[row.status] = n;
    total += n;
  }
  return { total, byStatus: counts };
};

/** All figures are derived directly from PostgreSQL at call time; nothing is cached in fields. */
@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(RequestEntity)
    private readonly requestsRepository: Repository<RequestEntity>,
    @InjectRepository(CategoryEntity)
    private readonly categoriesRepository: Repository<CategoryEntity>,
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
    @InjectRepository(FeedbackEntity)
    private readonly feedbackRepository: Repository<FeedbackEntity>,
  ) {}

  async dashboard(user: AuthUser) {
    switch (user.role) {
      case Role.REQUESTER: {
        const rows = await this.requestsRepository
          .createQueryBuilder('r')
          .select('r.status', 'status')
          .addSelect('COUNT(*)', 'count')
          .where('r.requesterId = :userId', { userId: user.id })
          .groupBy('r.status')
          .getRawMany<{ status: RequestStatus; count: string }>();

        const { total, byStatus } = toStatusCounts(rows);
        return { role: user.role, total, byStatus };
      }

      case Role.TECHNICIAN: {
        const rows = await this.requestsRepository
          .createQueryBuilder('r')
          .select('r.status', 'status')
          .addSelect('COUNT(*)', 'count')
          .where('r.assignedTechnicianId = :userId', { userId: user.id })
          .groupBy('r.status')
          .getRawMany<{ status: RequestStatus; count: string }>();

        const { total, byStatus } = toStatusCounts(rows);
        const currentWorkload = (Object.entries(byStatus) as Array<[RequestStatus, number]>)
          .filter(([status]) => isWorkloadStatus(status))
          .reduce((sum, [, n]) => sum + n, 0);

        return {
          role: user.role,
          total,
          byStatus,
          currentWorkload,
          workloadLimit: MAX_TECHNICIAN_JOBS,
        };
      }

      default: {
        const [statusRows, categoryRows, categories, technicians, workloadRows] = await Promise.all([
          this.requestsRepository
            .createQueryBuilder('r')
            .select('r.status', 'status')
            .addSelect('COUNT(*)', 'count')
            .groupBy('r.status')
            .getRawMany<{ status: RequestStatus; count: string }>(),
          this.requestsRepository
            .createQueryBuilder('r')
            .select('r.categoryId', 'categoryId')
            .addSelect('COUNT(*)', 'count')
            .groupBy('r.categoryId')
            .getRawMany<{ categoryId: number; count: string }>(),
          this.categoriesRepository.find({ order: { id: 'ASC' } }),
          this.usersRepository.find({
            where: { role: Role.TECHNICIAN },
            order: { id: 'ASC' },
          }),
          this.requestsRepository
            .createQueryBuilder('r')
            .select('r.assignedTechnicianId', 'technicianId')
            .addSelect('COUNT(*)', 'count')
            .where('r.assignedTechnicianId IS NOT NULL')
            .andWhere('r.status IN (:...statuses)', {
              statuses: [RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS],
            })
            .groupBy('r.assignedTechnicianId')
            .getRawMany<{ technicianId: number; count: string }>(),
        ]);

        const { total, byStatus } = toStatusCounts(statusRows);
        const categoryCounts = new Map(categoryRows.map((row) => [Number(row.categoryId), Number(row.count)]));
        const workloadMap = new Map(workloadRows.map((row) => [Number(row.technicianId), Number(row.count)]));

        return {
          role: user.role,
          total,
          byStatus,
          byCategory: categories.map((c) => ({
            categoryId: c.id,
            name: c.name,
            active: c.active,
            count: categoryCounts.get(c.id) ?? 0,
          })),
          technicianWorkload: technicians.map((t) => ({
            technicianId: t.id,
            fullName: t.fullName,
            currentWorkload: workloadMap.get(t.id) ?? 0,
            workloadLimit: MAX_TECHNICIAN_JOBS,
          })),
        };
      }
    }
  }

  async technicianRatings() {
    const [technicians, feedbackStats] = await Promise.all([
      this.usersRepository.find({
        where: { role: Role.TECHNICIAN },
        order: { id: 'ASC' },
      }),
      this.feedbackRepository
        .createQueryBuilder('f')
        .select('f.technicianId', 'technicianId')
        .addSelect('COUNT(*)', 'count')
        .addSelect('AVG(f.rating)', 'avg')
        .groupBy('f.technicianId')
        .getRawMany<{ technicianId: number; count: string; avg: string | null }>(),
    ]);

    const statsMap = new Map(
      feedbackStats.map((row) => [
        Number(row.technicianId),
        { count: Number(row.count), avg: row.avg === null ? null : Number(row.avg) },
      ]),
    );

    return technicians.map((t) => {
      const stat = statsMap.get(t.id);
      const feedbackCount = stat?.count ?? 0;
      const avg = stat?.avg ?? null;
      return {
        technicianId: t.id,
        fullName: t.fullName,
        feedbackCount,
        averageRating: avg === null ? null : Math.round((avg + Number.EPSILON) * 100) / 100,
      };
    });
  }
}
