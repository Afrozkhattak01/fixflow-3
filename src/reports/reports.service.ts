import { Inject, Injectable } from '@nestjs/common';
import { RequestStatus, Role, isWorkloadStatus, MAX_TECHNICIAN_JOBS } from '../common/enums';
import { AuthUser } from '../common/http';
import { FIXFLOW_STORE, FixflowStore, RequestRecord } from '../storage/store.interface';

const emptyCounts = () =>
  Object.fromEntries(Object.values(RequestStatus).map((s) => [s, 0])) as Record<RequestStatus, number>;
const countByStatus = (rows: RequestRecord[]) => {
  const c = emptyCounts();
  for (const r of rows) c[r.status]++;
  return c;
};

/** All figures are derived from stored data at call time; nothing is cached in fields. */
@Injectable()
export class ReportsService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixflowStore) {}

  dashboard(user: AuthUser) {
    switch (user.role) {
      case Role.REQUESTER: {
        const mine = this.store.find('requests', (r) => r.requesterId === user.id);
        return { role: user.role, total: mine.length, byStatus: countByStatus(mine) };
      }
      case Role.TECHNICIAN: {
        const mine = this.store.find('requests', (r) => r.assignedTechnicianId === user.id);
        return {
          role: user.role,
          total: mine.length,
          byStatus: countByStatus(mine),
          currentWorkload: mine.filter((r) => isWorkloadStatus(r.status)).length,
          workloadLimit: MAX_TECHNICIAN_JOBS,
        };
      }
      default: {
        const all = this.store.find('requests');
        const categories = this.store.find('categories').sort((a, b) => a.id - b.id);
        return {
          role: user.role,
          total: all.length,
          byStatus: countByStatus(all),
          byCategory: categories.map((c) => ({
            categoryId: c.id, name: c.name, active: c.active, count: all.filter((r) => r.categoryId === c.id).length,
          })),
          technicianWorkload: this.store.find('users', (u) => u.role === Role.TECHNICIAN).map((t) => ({
            technicianId: t.id, fullName: t.fullName,
            currentWorkload: all.filter((r) => r.assignedTechnicianId === t.id && isWorkloadStatus(r.status)).length,
            workloadLimit: MAX_TECHNICIAN_JOBS,
          })),
        };
      }
    }
  }

  technicianRatings() {
    const feedback = this.store.find('feedback');
    return this.store.find('users', (u) => u.role === Role.TECHNICIAN).map((t) => {
      const mine = feedback.filter((f) => f.technicianId === t.id);
      const avg = mine.length ? mine.reduce((s, f) => s + f.rating, 0) / mine.length : null;
      return {
        technicianId: t.id, fullName: t.fullName, feedbackCount: mine.length,
        averageRating: avg === null ? null : Math.round((avg + Number.EPSILON) * 100) / 100,
      };
    });
  }
}
