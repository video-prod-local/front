import { QueryClient } from '@tanstack/react-query';

// QueryClient único do app (app local de usuário único — sem logout/limpeza de sessão).
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
});
