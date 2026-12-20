import axios, { AxiosError } from 'axios';
import {
  ApiResponse,
  Category,
  DashboardData,
  Feedback,
  ListRequestsParams,
  LoginResponse,
  MaintenanceRequest,
  PaginatedRequests,
  Priority,
  RequestDetails,
  TechnicianRating,
  User,
} from '../types';

export const TOKEN_STORAGE_KEY = 'fixflow_token';
export const USER_STORAGE_KEY = 'fixflow_user';

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

let onUnauthorizedCallback: (() => void) | null = null;

export const registerUnauthorizedHandler = (cb: (() => void) | null) => {
  onUnauthorizedCallback = cb;
};

export const apiClient = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

// Attach JWT access token to every outgoing request
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle expired/invalid sessions globally (skip login/register 401s so forms show real error)
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const url = error.config?.url ?? '';
    const isAuthAttempt = url.includes('/auth/login') || url.includes('/auth/register');
    if (error.response?.status === 401 && !isAuthAttempt && onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
    return Promise.reject(error);
  },
);

/** Extract a human-readable error message from NestJS error responses. */
export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string | string[] } | undefined;
    if (Array.isArray(data?.message)) return data.message.join(', ');
    if (typeof data?.message === 'string' && data.message.trim()) return data.message;
    if (!error.response) return 'Cannot reach the FixFlow API server. Please ensure the backend is running.';
    return fallback;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

// ---------- Auth ----------
export const authApi = {
  register: async (payload: { fullName: string; email: string; password: string }): Promise<User> => {
    const res = await apiClient.post<ApiResponse<User>>('/auth/register', payload);
    return res.data.data;
  },
  login: async (payload: { email: string; password: string }): Promise<LoginResponse> => {
    const res = await apiClient.post<ApiResponse<LoginResponse>>('/auth/login', payload);
    return res.data.data;
  },
};

// ---------- Categories ----------
export const categoriesApi = {
  list: async (): Promise<Category[]> => {
    const res = await apiClient.get<ApiResponse<Category[]>>('/categories');
    return res.data.data;
  },
  create: async (payload: { name: string; description: string; active?: boolean }): Promise<Category> => {
    const res = await apiClient.post<ApiResponse<Category>>('/categories', payload);
    return res.data.data;
  },
  update: async (
    id: number,
    payload: { name?: string; description?: string; active?: boolean },
  ): Promise<Category> => {
    const res = await apiClient.patch<ApiResponse<Category>>(`/categories/${id}`, payload);
    return res.data.data;
  },
};

// ---------- Requests ----------
export const requestsApi = {
  list: async (params: ListRequestsParams = {}): Promise<PaginatedRequests> => {
    const cleanParams: Record<string, string | number> = {};
    if (params.search && params.search.trim()) cleanParams.search = params.search.trim();
    if (params.categoryId) cleanParams.categoryId = params.categoryId;
    if (params.status) cleanParams.status = params.status;
    if (params.priority) cleanParams.priority = params.priority;
    if (params.page) cleanParams.page = params.page;
    if (params.limit) cleanParams.limit = params.limit;

    const res = await apiClient.get<ApiResponse<PaginatedRequests>>('/requests', {
      params: cleanParams,
    });
    return res.data.data;
  },
  details: async (id: number): Promise<RequestDetails> => {
    const res = await apiClient.get<ApiResponse<RequestDetails>>(`/requests/${id}`);
    return res.data.data;
  },
  create: async (payload: {
    title: string;
    description: string;
    categoryId: number;
    building: string;
    room: string;
    priority: Priority;
  }): Promise<MaintenanceRequest> => {
    const res = await apiClient.post<ApiResponse<MaintenanceRequest>>('/requests', payload);
    return res.data.data;
  },
  update: async (
    id: number,
    payload: Partial<{
      title: string;
      description: string;
      categoryId: number;
      building: string;
      room: string;
      priority: Priority;
    }>,
  ): Promise<MaintenanceRequest> => {
    const res = await apiClient.patch<ApiResponse<MaintenanceRequest>>(`/requests/${id}`, payload);
    return res.data.data;
  },
  cancel: async (id: number, note?: string): Promise<MaintenanceRequest> => {
    const res = await apiClient.post<ApiResponse<MaintenanceRequest>>(
      `/requests/${id}/cancel`,
      note ? { note } : {},
    );
    return res.data.data;
  },
  assign: async (id: number, technicianId: number): Promise<MaintenanceRequest> => {
    const res = await apiClient.post<ApiResponse<MaintenanceRequest>>(`/requests/${id}/assign`, {
      technicianId,
    });
    return res.data.data;
  },
  start: async (id: number, note?: string): Promise<MaintenanceRequest> => {
    const res = await apiClient.post<ApiResponse<MaintenanceRequest>>(
      `/requests/${id}/start`,
      note ? { note } : {},
    );
    return res.data.data;
  },
  resolve: async (id: number, resolutionNote: string): Promise<MaintenanceRequest> => {
    const res = await apiClient.post<ApiResponse<MaintenanceRequest>>(`/requests/${id}/resolve`, {
      resolutionNote,
    });
    return res.data.data;
  },
  close: async (id: number, note?: string): Promise<MaintenanceRequest> => {
    const res = await apiClient.post<ApiResponse<MaintenanceRequest>>(
      `/requests/${id}/close`,
      note ? { note } : {},
    );
    return res.data.data;
  },
  reopen: async (id: number, reason: string): Promise<MaintenanceRequest> => {
    const res = await apiClient.post<ApiResponse<MaintenanceRequest>>(`/requests/${id}/reopen`, {
      reason,
    });
    return res.data.data;
  },
  submitFeedback: async (
    id: number,
    payload: { rating: number; comment?: string },
  ): Promise<Feedback> => {
    const res = await apiClient.post<ApiResponse<Feedback>>(`/requests/${id}/feedback`, payload);
    return res.data.data;
  },
};

// ---------- Reports ----------
export const reportsApi = {
  dashboard: async (): Promise<DashboardData> => {
    const res = await apiClient.get<ApiResponse<DashboardData>>('/dashboard');
    return res.data.data;
  },
  technicians: async (): Promise<TechnicianRating[]> => {
    const res = await apiClient.get<ApiResponse<TechnicianRating[]>>('/reports/technicians');
    return res.data.data;
  },
};
