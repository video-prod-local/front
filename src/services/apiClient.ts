import axios from 'axios';
import type { AxiosError, AxiosRequestConfig } from 'axios';
import type { ApiFailure, NormalizedApiError } from '../types/api.ts';

// Base: VITE_API_URL (produção) ou proxy do Vite '/api' → localhost:3333 (dev).
// App local sem login: nenhum token/header de autenticação é enviado.
export const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

const apiClient = axios.create({ baseURL: API_BASE_URL, timeout: 60_000 });

interface Envelope<T> {
  success: boolean;
  data: T;
  message?: string;
}

// Converte erro axios/API ({ success:false, message, code }) em erro normalizado em PT-BR.
export function toApiError(error: unknown): NormalizedApiError {
  const axiosError = error as AxiosError<ApiFailure>;
  const data = axiosError?.response?.data;
  const hasResponse = Boolean(axiosError?.response);
  const isNetworkFailure = !hasResponse && (axiosError?.code === 'ERR_NETWORK' || axiosError?.message === 'Network Error');
  const isTimeout = axiosError?.code === 'ECONNABORTED';

  let message: string;
  if (isNetworkFailure) {
    message = 'Não foi possível falar com a API local. Verifique se a API está rodando (porta 3333).';
  } else if (isTimeout) {
    message = 'A API demorou demais para responder. Tente novamente.';
  } else if (data && typeof data.message === 'string' && data.message) {
    message = data.message;
  } else if (hasResponse && axiosError.response?.status === 502) {
    message = 'Não foi possível falar com a API local. Verifique se a API está rodando (porta 3333).';
  } else {
    message = axiosError?.message || 'Erro inesperado.';
  }

  return {
    message,
    status: axiosError?.response?.status ?? 0,
    code: data?.code ?? axiosError?.code ?? 'UNKNOWN',
    ...(data?.errors !== undefined ? { errors: data.errors } : {}),
  };
}

export async function getData<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.get<Envelope<T>>(url, config);
  return response.data.data;
}

export async function postData<T>(url: string, body: unknown, config?: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.post<Envelope<T>>(url, body, config);
  return response.data.data;
}

export async function putData<T>(url: string, body: unknown, config?: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.put<Envelope<T>>(url, body, config);
  return response.data.data;
}

export async function patchData<T>(url: string, body: unknown, config?: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.patch<Envelope<T>>(url, body, config);
  return response.data.data;
}

export async function deleteData<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.delete<Envelope<T>>(url, config);
  return response.data.data;
}

export default apiClient;
