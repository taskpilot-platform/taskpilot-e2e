import { test, expect } from '@playwright/test';
import { authClient, projectClient, taskClient, meetingClient, chatClient } from '../../src/api/index.js';

test.describe('Journey 6: Member Revocation & In-Flight Token Invalidation Lifecycle', () => {

  test('J-06: Remove member while holding LiveKit token, assigned to active task, and present in chat', async () => {
    test.setTimeout(60000);
    const runId = Date.now().toString(36) + Math.random().toString(36).substring(2, 6);

    const pmUser = {
      fullName: `PM Revoke ${runId}`,
      email: `pm_j6_${runId}@taskpilot-test.com`,
      password: 'Password123!',
    };
    const devUser = {
      fullName: `Dev To Revoke ${runId}`,
      email: `dev_j6_${runId}@taskpilot-test.com`,
      password: 'Password123!',
    };

    // 1. Register & login PM
    await authClient.register(pmUser);
    const pmLogin = await authClient.login({ email: pmUser.email, password: pmUser.password });
    const pmToken = pmLogin.data.data.token;

    // 2. Register & login Dev
    await authClient.register(devUser);
    const devLogin = await authClient.login({ email: devUser.email, password: devUser.password });
    const devToken = devLogin.data.data.token || devLogin.data.data.accessToken;
    const meDev = await authClient.getMe(devToken);
    const devUserId = meDev.data.data.id;

    // 3. PM creates Project
    const createPrj = await projectClient.createProject({
      name: `Revocation Test Project ${runId}`,
      description: 'Project to test access boundary revocation',
    }, pmToken);
    expect([200, 201]).toContain(createPrj.status);
    const projectId = createPrj.data?.data?.id || createPrj.data?.id;
    const projectCode = createPrj.data?.data?.inviteCode || createPrj.data?.data?.projectCode || `PRJ-${projectId}`;

    // 4. Dev joins Project
    const joinRes = await projectClient.joinProject(projectCode, devToken);
    expect([200, 201]).toContain(joinRes.status);

    // 5. Dev is assigned an active task
    const taskRes = await taskClient.createTask({
      title: 'Active Task Assigned to Soon-to-be Revoked Member',
      description: 'Task assigned to member before removal',
      projectId: projectId,
      assigneeId: devUserId,
      priority: 'MEDIUM',
    }, pmToken);
    expect([200, 201]).toContain(taskRes.status);
    const taskId = taskRes.data?.data?.id || taskRes.data?.id;

    // 6. Dev participates in Chat
    const chatMsg = await chatClient.sendMessage(projectId, {
      content: `Hello team, starting work now [${runId}]`,
    }, devToken);
    expect([200, 201]).toContain(chatMsg.status);

    // 7. PM schedules meeting and Dev acquires LiveKit token
    const meetingRes = await meetingClient.createMeeting(projectId, {
      title: `Standup Call ${runId}`,
      scheduledStartTime: new Date(Date.now() + 3600000).toISOString(),
    }, pmToken);
    expect([200, 201]).toContain(meetingRes.status);
    const meetingId = meetingRes.data?.data?.id || meetingRes.data?.id;

    const devJoinMeeting = await meetingClient.joinMeeting(projectId, meetingId, devToken);
    expect([200, 201]).toContain(devJoinMeeting.status);
    const livekitToken = devJoinMeeting.data?.data?.token || devJoinMeeting.data?.token;
    expect(livekitToken).toBeDefined();

    // 8. Find member in project member list
    const membersRes = await projectClient.getMembers(projectId, pmToken);
    expect(membersRes.status).toBe(200);

    // 9. PM REMOVES DEV FROM PROJECT
    const removeRes = await projectClient.removeMember(projectId, devUserId, pmToken);
    expect([200, 204]).toContain(removeRes.status);

    // 10. Verification: Dev is revoked and rejected on project operations
    // A. Dev reading project chat history is now rejected (403 Forbidden)
    const chatHistoryRes = await chatClient.getChatHistory(projectId, devToken);
    expect([401, 403, 404]).toContain(chatHistoryRes.status);

    // B. Dev sending chat message is rejected (403 Forbidden)
    const sendChatRes = await chatClient.sendMessage(projectId, { content: 'Sneak post after removal' }, devToken);
    expect([403, 404]).toContain(sendChatRes.status);

    // C. Dev attempting to modify task is rejected (403 Forbidden)
    const updateTaskRes = await taskClient.updateTask(taskId, { title: 'Unauthorized Modification' }, devToken);
    expect([403, 404]).toContain(updateTaskRes.status);

    // D. Dev attempting to join meeting is rejected (403 Forbidden)
    const reJoinMeeting = await meetingClient.joinMeeting(projectId, meetingId, devToken);
    expect([403, 404]).toContain(reJoinMeeting.status);
  });
});
