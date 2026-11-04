import { HttpClient, HttpResponse } from '../http.js';

export interface CreateProjectRequest {
  name: string;
  description?: string;
  startDate?: string;
  endDate?: string;
}

export interface ProjectResponse {
  id: number;
  name: string;
  description: string;
  inviteCode: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  ownerId?: number;
}

export class ProjectClient {
  constructor(private http: HttpClient) {}

  public getMyProjects(token: string): Promise<HttpResponse<any>> {
    return this.http.get<any>('/v1/projects/my', { token });
  }

  public getProject(id: number, token: string): Promise<HttpResponse<any>> {
    return this.http.get<any>(`/v1/projects/${id}`, { token });
  }

  public createProject(req: CreateProjectRequest, token: string): Promise<HttpResponse<any>> {
    return this.http.post<any>('/v1/projects', req, { token });
  }

  public updateProject(id: number, req: Partial<CreateProjectRequest>, token: string): Promise<HttpResponse<any>> {
    return this.http.put<any>(`/v1/projects/${id}`, req, { token });
  }

  public deleteProject(id: number, token: string): Promise<HttpResponse<void>> {
    return this.http.delete<void>(`/v1/projects/${id}`, { token });
  }

  public joinProject(projectCode: string, token: string): Promise<HttpResponse<any>> {
    return this.http.post('/v1/projects/join', { projectCode }, { token });
  }

  public getMembers(id: number, token: string): Promise<HttpResponse<any[]>> {
    return this.http.get<any[]>(`/v1/projects/${id}/members`, { token });
  }

  public updateMemberRole(id: number, memberId: number, role: 'MANAGER' | 'MEMBER', token: string): Promise<HttpResponse<any>> {
    return this.http.put(`/v1/projects/${id}/members/${memberId}/role`, { role }, { token });
  }

  public removeMember(id: number, memberId: number, token: string): Promise<HttpResponse<void>> {
    return this.http.delete<void>(`/v1/projects/${id}/members/${memberId}`, { token });
  }

  public archiveProject(id: number, token: string): Promise<HttpResponse<void>> {
    return this.http.post<void>(`/v1/projects/${id}/archive`, {}, { token });
  }

  public restoreProject(id: number, token: string): Promise<HttpResponse<void>> {
    return this.http.post<void>(`/v1/projects/${id}/restore`, {}, { token });
  }

  public leaveProject(id: number, token: string): Promise<HttpResponse<void>> {
    return this.http.delete<void>(`/v1/projects/${id}/leave`, { token });
  }

  public getProjectSummary(id: number, token: string): Promise<HttpResponse<any>> {
    return this.http.get<any>(`/v1/projects/${id}/summary`, { token });
  }

  public getLabels(projectId: number, token: string): Promise<HttpResponse<any[]>> {
    return this.http.get<any[]>(`/v1/projects/${projectId}/labels`, { token });
  }

  public createLabel(projectId: number, req: { name: string; color?: string }, token: string): Promise<HttpResponse<any>> {
    return this.http.post<any>(`/v1/projects/${projectId}/labels`, req, { token });
  }

  public deleteLabel(projectId: number, labelId: number, token: string): Promise<HttpResponse<void>> {
    return this.http.delete<void>(`/v1/projects/${projectId}/labels/${labelId}`, { token });
  }
}
