import { HttpClient, HttpResponse } from '../http.js';

export interface DocumentResponse {
  id: number;
  projectId: number;
  fileName: string;
  originalName: string;
  fileSize: number;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  chunkCount: number;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScoredChunk {
  chunkId: number;
  documentId: number;
  content: string;
  score: number;
  chunkIndex: number;
}

export class DocumentClient {
  constructor(private http: HttpClient) {}

  public uploadDocument(
    projectId: number,
    formData: FormData,
    token: string
  ): Promise<HttpResponse<DocumentResponse>> {
    return this.http.post<DocumentResponse>(
      `/v1/projects/${projectId}/documents`,
      formData,
      { token }
    );
  }

  public listDocuments(projectId: number, token: string): Promise<HttpResponse<DocumentResponse[]>> {
    return this.http.get<DocumentResponse[]>(`/v1/projects/${projectId}/documents`, { token });
  }

  public getDocument(projectId: number, documentId: number, token: string): Promise<HttpResponse<DocumentResponse>> {
    return this.http.get<DocumentResponse>(`/v1/projects/${projectId}/documents/${documentId}`, { token });
  }

  public deleteDocument(projectId: number, documentId: number, token: string): Promise<HttpResponse<void>> {
    return this.http.delete<void>(`/v1/projects/${projectId}/documents/${documentId}`, { token });
  }

  public retryIngestion(projectId: number, documentId: number, token: string): Promise<HttpResponse<DocumentResponse>> {
    return this.http.post<DocumentResponse>(`/v1/projects/${projectId}/documents/${documentId}/retry`, {}, { token });
  }

  public searchKnowledge(
    projectId: number,
    query: string,
    token: string,
    limit = 5,
    minScore = 0.55
  ): Promise<HttpResponse<ScoredChunk[]>> {
    return this.http.get<ScoredChunk[]>(`/v1/projects/${projectId}/documents/search`, {
      token,
      params: { query, limit, minScore },
    });
  }
}
