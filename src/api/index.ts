import { HttpClient, api } from './http.js';
import { AuthClient } from './clients/auth.client.js';
import { ProjectClient } from './clients/project.client.js';
import { TaskClient } from './clients/task.client.js';
import { SprintClient } from './clients/sprint.client.js';
import { CommentClient } from './clients/comment.client.js';
import { FileClient } from './clients/file.client.js';
import { ChatClient } from './clients/chat.client.js';
import { MeetingClient } from './clients/meeting.client.js';
import { AiClient } from './clients/ai.client.js';
import { DocumentClient } from './clients/document.client.js';

export const authClient = new AuthClient(api);
export const projectClient = new ProjectClient(api);
export const taskClient = new TaskClient(api);
export const sprintClient = new SprintClient(api);
export const commentClient = new CommentClient(api);
export const fileClient = new FileClient(api);
export const chatClient = new ChatClient(api);
export const meetingClient = new MeetingClient(api);
export const aiClient = new AiClient(api);
export const documentClient = new DocumentClient(api);

export {
  HttpClient,
  AuthClient,
  ProjectClient,
  TaskClient,
  SprintClient,
  CommentClient,
  FileClient,
  ChatClient,
  MeetingClient,
  AiClient,
  DocumentClient,
};
