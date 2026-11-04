import { test, expect } from '@playwright/test';
import { authClient, projectClient, taskClient, sprintClient, commentClient } from '../../src/api/index.js';

test.describe('Journey 1: Full Sprint Lifecycle & Execution', () => {

  test('J-01: End-to-end sprint planning, member collaboration, execution, and closure', async () => {
    test.setTimeout(60000);
    const runId = Date.now().toString(36) + Math.random().toString(36).substring(2, 6);

    const pmUser = {
      fullName: `PM ${runId}`,
      email: `pm_j1_${runId}@taskpilot-test.com`,
      password: 'Password123!',
    };
    const devUser = {
      fullName: `Dev ${runId}`,
      email: `dev_j1_${runId}@taskpilot-test.com`,
      password: 'Password123!',
    };

    // 1. Register & login PM
    await authClient.register(pmUser);
    const pmLogin = await authClient.login({ email: pmUser.email, password: pmUser.password });
    const pmToken = pmLogin.data.data.token;

    // 2. Register & login Dev
    await authClient.register(devUser);
    const devLogin = await authClient.login({ email: devUser.email, password: devUser.password });
    const devToken = devLogin.data.data.token;
    const meRes = await authClient.getMe(devToken);
    const devUserId = meRes.data.data.id;

    // 3. PM creates a new dedicated project
    const createRes = await projectClient.createProject({
      name: `Sprint Journey Project ${runId}`,
      description: 'E2E Cross-domain journey project',
    }, pmToken);
    expect([200, 201]).toContain(createRes.status);
    const projectId = createRes.data?.data?.id || createRes.data?.id;
    const projectCode = createRes.data?.data?.inviteCode || createRes.data?.data?.projectCode || `PRJ-${projectId}`;
    expect(projectId).toBeDefined();

    // 4. Dev joins the project using projectCode
    const joinRes = await projectClient.joinProject(projectCode, devToken);
    expect([200, 201]).toContain(joinRes.status);

    // 5. Verify dev is now a member of the project
    const membersRes = await projectClient.getMembers(projectId, pmToken);
    const members = membersRes.data?.data || membersRes.data || [];
    const devMember = members.find((m: any) => m.userId === devUserId || m.email === devUser.email);
    expect(devMember).toBeDefined();

    // 6. PM creates a sprint in PLANNING status
    const sprintRes = await sprintClient.createSprint(projectId, {
      name: `Sprint 1 - Foundation ${runId}`,
      goal: 'Deliver core foundation',
      startDate: new Date().toISOString(),
      endDate: new Date(Date.now() + 14 * 86400000).toISOString(),
    }, pmToken);
    expect([200, 201]).toContain(sprintRes.status);
    const sprintId = sprintRes.data?.data?.id || sprintRes.data?.id;
    expect(sprintId).toBeDefined();

    // 7. PM creates a task assigned to Dev in this project
    const taskRes = await taskClient.createTask({
      title: `Core Architecture Task ${runId}`,
      description: 'Implement backend foundation for sprint',
      status: 'TODO',
      priority: 'HIGH',
      projectId: projectId,
      assignedToId: devUserId,
    }, pmToken);
    expect([200, 201]).toContain(taskRes.status);
    const taskId = taskRes.data?.data?.id || taskRes.data?.id;
    expect(taskId).toBeDefined();

    // 8. PM starts the sprint -> transitions to ACTIVE
    const startRes = await sprintClient.startSprint(projectId, sprintId, pmToken);
    expect(startRes.status).toBe(200);

    // 9. Dev moves task to IN_PROGRESS
    const inProgressRes = await taskClient.moveTaskKanban(taskId, { status: 'IN_PROGRESS', position: 1 }, devToken);
    expect(inProgressRes.status).toBe(200);

    // 10. Dev posts a work comment
    const commentRes = await commentClient.createComment(taskId, {
      content: 'Foundation work completed and passes all unit tests.',
    }, devToken);
    expect([200, 201]).toContain(commentRes.status);

    // 11. Dev moves task to DONE
    const doneRes = await taskClient.moveTaskKanban(taskId, { status: 'DONE', position: 1 }, devToken);
    expect(doneRes.status).toBe(200);

    // 12. PM completes the sprint -> transitions to COMPLETED
    const completeRes = await sprintClient.completeSprint(projectId, sprintId, pmToken);
    expect(completeRes.status).toBe(200);

    // 13. Verify task status is DONE
    const finalTask = await taskClient.getTask(taskId, pmToken);
    expect(finalTask.status).toBe(200);
    const taskObj = finalTask.data?.data?.task || finalTask.data?.data;
    expect(taskObj.status).toBe('DONE');

    // Cleanup: PM deletes the test project
    await projectClient.deleteProject(projectId, pmToken);
  });

});
