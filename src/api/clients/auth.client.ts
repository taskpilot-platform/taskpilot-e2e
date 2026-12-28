import { HttpClient, HttpResponse } from '../http.js';
import { markEmailVerified } from '../../db/verify.js';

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

  /**
   * Registers a user. The backend only creates a PENDING_EMAIL account, so when E2E database
   * credentials are configured the new account is activated directly in the DB (see db/verify.ts)
   * to let tests log in. Pass { verify: false } to keep the account unverified.
   */
  public async register(req: RegisterRequest, opts: { verify?: boolean } = {}): Promise<HttpResponse<any>> {
    const res = await this.http.post<any>('/v1/auth/register', req);
    if (opts.verify !== false && (res.status === 200 || res.status === 201)) {
      await markEmailVerified(req.email);
    }
    return res;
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

  public updateProfile(data: { fullName: string; avatarUrl?: string }, token: string): Promise<HttpResponse<any>> {
    return this.http.put('/v1/users/me', data, { token });
  }

  public changePassword(data: { oldPassword?: string; newPassword: string }, token: string): Promise<HttpResponse<any>> {
    return this.http.put('/v1/users/me/password', data, { token });
  }

  public uploadAvatar(file: Blob, filename: string, token: string): Promise<HttpResponse<any>> {
    const formData = new FormData();
    formData.append('file', file, filename);
    return this.http.post<any>('/v1/users/me/avatar', formData, { token });
  }

  public deleteAccount(token: string): Promise<HttpResponse<any>> {
    return this.http.delete('/v1/users/me', { token });
  }

  public getMySkills(token: string): Promise<HttpResponse<any[]>> {
    return this.http.get<any[]>('/v1/users/me/skills', { token });
  }

  public getSkillDirectory(token: string): Promise<HttpResponse<any[]>> {
    return this.http.get<any[]>('/v1/users/me/skills/directory', { token });
  }

  public addSkill(req: { skillId: number; level: number }, token: string): Promise<HttpResponse<any>> {
    return this.http.post<any>('/v1/users/me/skills', req, { token });
  }

  public updateSkill(skillId: number, level: number, token: string): Promise<HttpResponse<any>> {
    return this.http.put<any>(`/v1/users/me/skills/${skillId}`, { level }, { token });
  }
}
