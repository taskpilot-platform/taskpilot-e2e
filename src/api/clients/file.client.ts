import { HttpClient, HttpResponse } from '../http.js';

export interface ProjectFileResponse {
  id: number;
  projectId: number;
  uploaderId: number;
  uploaderName?: string;
  uploaderEmail?: string;
  fileName: string;
  originalName: string;
  fileSize: number;
  contentType: string;
  storageKey?: string;
  storageBucket?: string;
  description?: string;
  createdAt: string;
  updatedAt?: string;
}

export class FileClient {
  constructor(private http: HttpClient) {}

  public uploadFile(projectId: number, formData: FormData, token: string): Promise<HttpResponse<ProjectFileResponse>> {
    return this.http.post<ProjectFileResponse>(`/v1/projects/${projectId}/files`, formData, { token });
  }

  public listFiles(projectId: number, token: string, page = 0, size = 20): Promise<HttpResponse<any>> {
    return this.http.get(`/v1/projects/${projectId}/files`, { token, params: { page, size } });
  }

  public downloadFile(projectId: number, fileId: number, token: string, asBuffer = false): Promise<HttpResponse<any>> {
    return this.http.get(`/v1/projects/${projectId}/files/${fileId}/download`, { token, asBuffer });
  }

  public deleteFile(projectId: number, fileId: number, token: string): Promise<HttpResponse<void>> {
    return this.http.delete<void>(`/v1/projects/${projectId}/files/${fileId}`, { token });
  }
}
