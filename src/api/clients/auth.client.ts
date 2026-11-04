import { HttpClient, HttpResponse } from '../http.js';

export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
  role?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  user: {
    id: number;
    email: string;
    fullName: string;
    role: string;
    avatarUrl?: string;
  };
}

export class AuthClient {
  constructor(private http: HttpClient) {}

  public register(req: RegisterRequest): Promise<HttpResponse<any>> {
    return this.http.post<any>('/v1/auth/register', req);
  }

  public login(req: LoginRequest): Promise<HttpResponse<any>> {
    return this.http.post<any>('/v1/auth/login', req);
  }

  public refresh(refreshToken: string): Promise<HttpResponse<any>> {
    return this.http.post<any>('/v1/auth/refresh', { refreshToken });
  }

  public logout(refreshToken: string, token?: string): Promise<HttpResponse<any>> {
    return this.http.post<any>('/v1/auth/logout', { refreshToken }, { token });
  }

  public forgotPassword(email: string): Promise<HttpResponse<any>> {
    return this.http.post<any>('/v1/auth/forgot-password', { email });
  }

  public resetPassword(token: string, newPassword: string): Promise<HttpResponse<any>> {
    return this.http.post<any>('/v1/auth/reset-password', { token, newPassword });
  }

  public getOAuth2Providers(): Promise<HttpResponse<string[]>> {
    return this.http.get<string[]>('/v1/auth/oauth2/providers');
  }

  public getMe(token: string): Promise<HttpResponse<any>> {
    return this.http.get('/v1/users/me', { token });
  }
}
