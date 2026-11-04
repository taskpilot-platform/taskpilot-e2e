import { HttpClient, HttpResponse } from '../http.js';

export interface ChatSessionResponse {
  id: number;
  title: string;
  projectId?: number;
  createdAt: string;
  updatedAt: string;
}

export class AiClient {
  constructor(private http: HttpClient) {}

  public createSession(title: string, projectId: number | undefined, token: string): Promise<HttpResponse<ChatSessionResponse>> {
    return this.http.post<ChatSessionResponse>('/v1/ai/sessions', { title, projectId }, { token });
  }

  public getSessions(token: string, page = 0, size = 20): Promise<HttpResponse<any>> {
    return this.http.get('/v1/ai/sessions', { token, params: { page, size } });
  }

  public getSession(sessionId: number, token: string): Promise<HttpResponse<ChatSessionResponse>> {
    return this.http.get<ChatSessionResponse>(`/v1/ai/sessions/${sessionId}`, { token });
  }

  public updateTitle(sessionId: number, title: string, token: string): Promise<HttpResponse<void>> {
    return this.http.patch<void>(`/v1/ai/sessions/${sessionId}/title`, undefined, { token, params: { title } });
  }

  public deleteSession(sessionId: number, token: string): Promise<HttpResponse<void>> {
    return this.http.delete<void>(`/v1/ai/sessions/${sessionId}`, { token });
  }

  public warmup(sessionId: number, token: string): Promise<HttpResponse<void>> {
    return this.http.post<void>(`/v1/ai/sessions/${sessionId}/warmup`, {}, { token });
  }

  public getMessages(sessionId: number, token: string): Promise<HttpResponse<any>> {
    return this.http.get(`/v1/ai/sessions/${sessionId}/messages`, { token });
  }

  public getLogs(token: string, page = 0, size = 20): Promise<HttpResponse<any>> {
    return this.http.get('/v1/ai/logs', { token, params: { page, size } });
  }

  public updateFeedback(logId: number, feedback: 'ACCEPTED' | 'REJECTED' | 'PENDING', token: string): Promise<HttpResponse<void>> {
    return this.http.patch<void>(`/v1/ai/logs/${logId}/feedback`, undefined, { token, params: { feedback } });
  }

  public getStreamStatus(sessionId: number, token: string, clientMessageId?: string): Promise<HttpResponse<any>> {
    return this.http.get(`/v1/ai/sessions/${sessionId}/stream-status`, { token, params: { clientMessageId } });
  }

  public autoAssign(req: { projectId: number; requiredSkills?: string[]; taskDifficulty?: number; taskTitle?: string }, token: string): Promise<HttpResponse<any>> {
    return this.http.post('/v1/ai/auto-assign', req, { token });
  }
}
