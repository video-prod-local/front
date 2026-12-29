// Tipos do contrato padrão da API: { success, data } | { success:false, code, message, errors? }

export interface ApiSuccess<T> {
  success: true;
  data: T;
  message?: string;
}

export interface ApiFailure {
  success: false;
  code: string;
  message: string;
  errors?: unknown;
}

export interface ApiListResponse<T> {
  items: T[];
  nextCursor: string | null;
}

export interface NormalizedApiError {
  message: string;
  status: number;
  code: string;
  errors?: unknown;
}
