import { apiCall, http } from './http';

export type LoginResponse = {
  token: string;
  driver?: {
    id?: string;
    name?: string;
    email?: string;
  };
};

export async function login(email: string, password: string) {
  return apiCall<LoginResponse>(() =>
    http.post('/api/auth/login', {
      email,
      password,
    })
  );
}

