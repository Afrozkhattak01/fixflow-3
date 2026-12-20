export enum Role {
  REQUESTER = 'REQUESTER',
  TECHNICIAN = 'TECHNICIAN',
  DISPATCHER = 'DISPATCHER',
}
export enum RequestStatus {
  OPEN = 'OPEN',
  ASSIGNED = 'ASSIGNED',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
  CLOSED = 'CLOSED',
  CANCELLED = 'CANCELLED',
}
export enum Priority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
}

export const MAX_ACTIVE_REQUESTS = 5;
export const MAX_TECHNICIAN_JOBS = 3;
export const isActiveStatus = (s: RequestStatus) =>
  s !== RequestStatus.CLOSED && s !== RequestStatus.CANCELLED;
export const isWorkloadStatus = (s: RequestStatus) =>
  s === RequestStatus.ASSIGNED || s === RequestStatus.IN_PROGRESS;

/** The only legal status transitions. Everything else is forbidden (409). */
export const ALLOWED_TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
  [RequestStatus.OPEN]: [RequestStatus.ASSIGNED, RequestStatus.CANCELLED],
  [RequestStatus.ASSIGNED]: [RequestStatus.IN_PROGRESS],
  [RequestStatus.IN_PROGRESS]: [RequestStatus.RESOLVED],
  [RequestStatus.RESOLVED]: [RequestStatus.CLOSED, RequestStatus.OPEN],
  [RequestStatus.CLOSED]: [],
  [RequestStatus.CANCELLED]: [],
};
