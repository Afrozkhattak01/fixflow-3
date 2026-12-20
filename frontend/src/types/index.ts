export type Role = 'REQUESTER' | 'TECHNICIAN' | 'DISPATCHER';

export type RequestStatus =
  | 'OPEN'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'CLOSED'
  | 'CANCELLED';

export type Priority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface ApiResponse<T> {
  success: true;
  data: T;
  requestId: string;
}

export interface User {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  categoryIds: number[];
  createdAt: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: string;
  user: User;
}

export interface Category {
  id: number;
  name: string;
  description: string;
  active: boolean;
  createdAt: string;
}

export interface MaintenanceRequest {
  id: number;
  title: string;
  description: string;
  categoryId: number;
  building: string;
  room: string;
  priority: Priority;
  status: RequestStatus;
  requesterId: number;
  assignedTechnicianId: number | null;
  resolvedByTechnicianId: number | null;
  resolutionNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Assignment {
  id: number;
  requestId: number;
  technicianId: number;
  assignedById: number;
  assignedAt: string;
  endedAt: string | null;
  endReason: string | null;
}

export interface HistoryEntry {
  id: number;
  requestId: number;
  oldStatus: RequestStatus | null;
  newStatus: RequestStatus;
  actorId: number;
  at: string;
  note: string | null;
}

export interface RequestDetails {
  request: MaintenanceRequest;
  assignment: Assignment | null;
  assignments: Assignment[];
  history: HistoryEntry[];
}

export interface Pagination {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface PaginatedRequests {
  items: MaintenanceRequest[];
  pagination: Pagination;
}

export interface Feedback {
  id: number;
  requestId: number;
  requesterId: number;
  technicianId: number;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export type StatusCounts = Record<RequestStatus, number>;

export interface CategoryCount {
  categoryId: number;
  name: string;
  active: boolean;
  count: number;
}

export interface TechnicianWorkload {
  technicianId: number;
  fullName: string;
  currentWorkload: number;
  workloadLimit: number;
}

export interface RequesterDashboard {
  role: 'REQUESTER';
  total: number;
  byStatus: StatusCounts;
}

export interface TechnicianDashboard {
  role: 'TECHNICIAN';
  total: number;
  byStatus: StatusCounts;
  currentWorkload: number;
  workloadLimit: number;
}

export interface DispatcherDashboard {
  role: 'DISPATCHER';
  total: number;
  byStatus: StatusCounts;
  byCategory: CategoryCount[];
  technicianWorkload: TechnicianWorkload[];
}

export type DashboardData =
  | RequesterDashboard
  | TechnicianDashboard
  | DispatcherDashboard;

export interface TechnicianRating {
  technicianId: number;
  fullName: string;
  feedbackCount: number;
  averageRating: number | null;
}

export interface ListRequestsParams {
  search?: string;
  categoryId?: number;
  status?: RequestStatus;
  priority?: Priority;
  page?: number;
  limit?: number;
}

export const ALL_STATUSES: RequestStatus[] = [
  'OPEN',
  'ASSIGNED',
  'IN_PROGRESS',
  'RESOLVED',
  'CLOSED',
  'CANCELLED',
];

export const ALL_PRIORITIES: Priority[] = ['LOW', 'MEDIUM', 'HIGH'];
