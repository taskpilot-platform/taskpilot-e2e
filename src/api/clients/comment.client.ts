import { HttpClient, HttpResponse } from '../http.js';

export interface CreateCommentRequest {
  content: string;
  parentCommentId?: number;
  mentionedUserIds?: number[];
}

export class CommentClient {
  constructor(private http: HttpClient) {}

  public getComments(taskId: number, token: string): Promise<HttpResponse<any[]>> {
    return this.http.get<any[]>(`/v1/tasks/${taskId}/comments`, { token });
  }

  public createComment(taskId: number, req: CreateCommentRequest, token: string): Promise<HttpResponse<any>> {
    return this.http.post<any>(`/v1/tasks/${taskId}/comments`, req, { token });
  }

  public getMentionCandidates(taskId: number, token: string, keyword?: string): Promise<HttpResponse<any[]>> {
    return this.http.get<any[]>(`/v1/tasks/${taskId}/comments/mention-candidates`, { token, params: { keyword } });
  }

  public deleteComment(taskId: number, commentId: number, token: string): Promise<HttpResponse<any>> {
    return this.http.delete<any>(`/v1/tasks/${taskId}/comments/${commentId}`, { token });
  }
}
