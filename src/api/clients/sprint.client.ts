import { HttpClient, HttpResponse } from '../http.js';

export interface CreateSprintRequest {
  name: string;
  goal?: string;
  startDate?: string;
  endDate?: string;
}

export class SprintClient {
  constructor(private http: HttpClient) {}

  public createSprint(projectId: number, req: CreateSprintRequest, token: string): Promise<HttpResponse<any>> {
    return this.http.post<any>(`/v1/projects/${projectId}/sprints`, req, { token });
  }

  public listSprints(projectId: number, token: string): Promise<HttpResponse<any[]>> {
    return this.http.get<any[]>(`/v1/projects/${projectId}/sprints`, { token });
  }

  public startSprint(projectId: number, sprintId: number, token: string): Promise<HttpResponse<any>> {
    return this.http.post<any>(`/v1/projects/${projectId}/sprints/${sprintId}/start`, {}, { token });
  }

  public completeSprint(projectId: number, sprintId: number, token: string): Promise<HttpResponse<any>> {
    return this.http.post<any>(`/v1/projects/${projectId}/sprints/${sprintId}/complete`, {}, { token });
  }

  public getBacklog(projectId: number, token: string): Promise<HttpResponse<any>> {
    return this.http.get<any>(`/v1/projects/${projectId}/backlog`, { token });
  }

  public getBoard(projectId: number, token: string): Promise<HttpResponse<any>> {
    return this.http.get<any>(`/v1/projects/${projectId}/board`, { token });
  }

  public deleteSprint(projectId: number, sprintId: number, token: string): Promise<HttpResponse<void>> {
    return this.http.delete<void>(`/v1/projects/${projectId}/sprints/${sprintId}`, { token });
  }
}
