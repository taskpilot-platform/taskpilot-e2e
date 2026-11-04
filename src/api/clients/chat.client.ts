import { HttpClient, HttpResponse } from '../http.js';

export interface ChatMessageRequest {
  content: string;
  clientMessageId?: string;
  attachmentId?: number;
}

export interface ChatMessageResponse {
  id: number;
  content: string;
  senderId: number;
  senderName: string;
  projectId: number;
  createdAt: string;
}

export class ChatClient {
  constructor(private http: HttpClient) {}

  public getChatHistory(projectId: number, token: string, page = 0, size = 50): Promise<HttpResponse<any>> {
    return this.http.get(`/v1/projects/${projectId}/chat/messages`, { token, params: { page, size } });
  }

  public sendMessage(projectId: number, req: ChatMessageRequest, token: string): Promise<HttpResponse<ChatMessageResponse>> {
    return this.http.post<ChatMessageResponse>(`/v1/projects/${projectId}/chat/messages`, req, { token });
  }
}
