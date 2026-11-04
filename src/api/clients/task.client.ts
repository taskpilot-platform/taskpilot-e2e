import { HttpClient, HttpResponse } from '../http.js';

export interface CreateTaskRequest {
  title: string;
  description?: string;
  status?: string;
  priority?: string;
  startDate?: string;
  dueDate?: string;
  assignedToId?: number;
  labelIds?: number[];
  requiredSkillIds?: number[];
  parentId?: number;
}

export interface TaskResponse {
  id: number;
  title: string;
  description: string;
  status: string;
  priority: string;
  projectId: number;
  assignedTo?: any;
  createdAt: string;
  updatedAt: string;
}

export class TaskClient {
  constructor(private http: HttpClient) {}

  public getTasks(projectId: number, token: string): Promise<HttpResponse<any>> {
    return this.http.get<any>('/v1/tasks', { token, params: { projectId } });
  }

  public getTask(id: number, token: string): Promise<HttpResponse<any>> {
    return this.http.get<any>(`/v1/tasks/${id}`, { token });
  }

  public createTask(req: CreateTaskRequest & { projectId: number }, token: string): Promise<HttpResponse<any>> {
    return this.http.post<any>('/v1/tasks', req, { token });
  }

  public updateTask(id: number, req: any, token: string): Promise<HttpResponse<any>> {
    return this.http.put<any>(`/v1/tasks/${id}`, req, { token });
  }

  public moveTaskKanban(id: number, req: { status: string; position?: number }, token: string): Promise<HttpResponse<any>> {
    return this.http.patch<any>(`/v1/tasks/${id}/kanban`, req, { token });
  }

  public getSubtasks(taskId: number, token: string): Promise<HttpResponse<any[]>> {
    return this.http.get<any[]>(`/v1/tasks/${taskId}/subtasks`, { token });
  }

  public deleteTask(id: number, token: string): Promise<HttpResponse<void>> {
    return this.http.delete<void>(`/v1/tasks/${id}`, { token });
  }

  public updateTaskSprint(id: number, sprintId: number | null, token: string): Promise<HttpResponse<any>> {
    return this.http.patch<any>(`/v1/tasks/${id}/sprint`, { sprintId }, { token });
  }

  public autoAssign(taskId: number, token: string): Promise<HttpResponse<any>> {
    return this.http.post(`/v1/ai/auto-assign`, { taskId }, { token });
  }
}
