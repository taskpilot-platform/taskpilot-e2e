import { HttpClient, HttpResponse } from '../http.js';

export interface CreateMeetingRequest {
  title: string;
  description?: string;
  recordingEnabled?: boolean;
  scheduledStartTime?: string;
  scheduledEndTime?: string;
}

export interface MeetingResponse {
  id: number;
  title: string;
  description: string;
  status: string;
  scheduledStartTime: string;
  scheduledEndTime: string;
  actualDurationSeconds?: number;
  aiSummary?: string;
  actionItemsJson?: string;
  projectId: number;
}

export class MeetingClient {
  constructor(private http: HttpClient) {}

  public getMeetings(projectId: number, token: string): Promise<HttpResponse<MeetingResponse[]>> {
    return this.http.get<MeetingResponse[]>(`/v1/projects/${projectId}/meetings`, { token });
  }

  public getMeetingsLegacyRoute(projectId: number, token: string): Promise<HttpResponse<MeetingResponse[]>> {
    return this.http.get<MeetingResponse[]>(`/projects/${projectId}/meetings`, { token });
  }

  public getProjectMeetings(projectId: number, token: string): Promise<HttpResponse<MeetingResponse[]>> {
    return this.getMeetings(projectId, token);
  }

  public getActiveMeeting(projectId: number, token: string): Promise<HttpResponse<MeetingResponse>> {
    return this.http.get<MeetingResponse>(`/v1/projects/${projectId}/meetings/active`, { token });
  }

  public getMyMeetings(token: string): Promise<HttpResponse<MeetingResponse[]>> {
    return this.http.get<MeetingResponse[]>(`/v1/meetings/my`, { token });
  }

  public getMyMeetingsLegacyRoute(token: string): Promise<HttpResponse<MeetingResponse[]>> {
    return this.http.get<MeetingResponse[]>(`/meetings/my`, { token });
  }

  public createMeeting(projectId: number, req: CreateMeetingRequest, token: string): Promise<HttpResponse<MeetingResponse>> {
    return this.http.post<MeetingResponse>(`/v1/projects/${projectId}/meetings`, req, { token });
  }

  public joinMeeting(projectId: number, meetingId: number, token: string): Promise<HttpResponse<{ token: string; roomName: string }>> {
    return this.http.post(`/v1/projects/${projectId}/meetings/${meetingId}/join`, {}, { token });
  }

  public leaveMeeting(projectId: number, meetingId: number, token: string): Promise<HttpResponse<void>> {
    return this.http.post<void>(`/v1/projects/${projectId}/meetings/${meetingId}/leave`, {}, { token });
  }

  public endMeeting(projectId: number, meetingId: number, token: string): Promise<HttpResponse<MeetingResponse>> {
    return this.http.patch<MeetingResponse>(`/v1/projects/${projectId}/meetings/${meetingId}/end`, {}, { token });
  }

  public getMeetingById(projectId: number, meetingId: number, token: string): Promise<HttpResponse<MeetingResponse>> {
    return this.http.get<MeetingResponse>(`/v1/projects/${projectId}/meetings/${meetingId}`, { token });
  }

  public getParticipants(projectId: number, meetingId: number, token: string): Promise<HttpResponse<any[]>> {
    return this.http.get<any[]>(`/v1/projects/${projectId}/meetings/${meetingId}/participants`, { token });
  }

  public updateRecordingFile(projectId: number, meetingId: number, recordingFileId: number, token: string): Promise<HttpResponse<MeetingResponse>> {
    return this.http.patch<MeetingResponse>(`/v1/projects/${projectId}/meetings/${meetingId}/recording`, { recordingFileId }, { token });
  }
}
