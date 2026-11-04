import { test, expect } from '@playwright/test';
import { authClient, projectClient, taskClient, sprintClient, meetingClient } from '../../src/api/index.js';

test.describe('Journey 5: Project Archiving Lifecycle with In-Flight Operations', () => {

  test('J-05: Project lifecycle archiving with active in-flight tasks, sprints, and meeting governance', async () => {
    test.setTimeout(60000);
    const runId = Date.now().toString(36) + Math.random().toString(36).substring(2, 6);

    const pmUser = {
      fullName: `PM Archive ${runId}`,
      email: `pm_j5_${runId}@taskpilot-test.com`,
      password: 'Password123!',
    };
    const devUser = {
      fullName: `Dev Archive ${runId}`,
      email: `dev_j5_${runId}@taskpilot-test.com`,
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

    // 3. PM creates Project
    const createPrj = await projectClient.createProject({
      name: `In-Flight Archive Project ${runId}`,
      description: 'Project to test governance when archived mid-flight',
    }, pmToken);
    expect([200, 201]).toContain(createPrj.status);
    const projectId = createPrj.data?.data?.id || createPrj.data?.id;
    const projectCode = createPrj.data?.data?.inviteCode || createPrj.data?.data?.projectCode || `PRJ-${projectId}`;

    // 4. Dev joins Project
    const joinRes = await projectClient.joinProject(projectCode, devToken);
    expect([200, 201]).toContain(joinRes.status);

    // 5. Create an in-flight Sprint
    const sprintRes = await sprintClient.createSprint(projectId, {
      name: `In-Flight Sprint ${runId}`,
      startDate: new Date().toISOString(),
      endDate: new Date(Date.now() + 14 * 86400000).toISOString(),
    }, pmToken);
    expect([200, 201]).toContain(sprintRes.status);
    const sprintId = sprintRes.data?.data?.id || sprintRes.data?.id;

    // 6. Create active in-flight Task
    const taskRes = await taskClient.createTask({
      title: 'In-Flight Active Feature Task',
      description: 'Executing task while project is running',
      projectId: projectId,
      sprintId: sprintId,
      priority: 'HIGH',
    }, pmToken);
    expect([200, 201]).toContain(taskRes.status);
    const taskId = taskRes.data?.data?.id || taskRes.data?.id;

    // 7. Schedule a Meeting
    const meetingRes = await meetingClient.createMeeting(projectId, {
      title: `Mid-Sprint Sync ${runId}`,
      scheduledStartTime: new Date(Date.now() + 3600000).toISOString(),
    }, pmToken);
    expect([200, 201]).toContain(meetingRes.status);

    // 8. ARCHIVE the Project
    const archiveRes = await projectClient.archiveProject(projectId, pmToken);
    expect([200, 204]).toContain(archiveRes.status);

    // 9. Verify Project status is ARCHIVED
    const projectDetails = await projectClient.getProject(projectId, pmToken);
    expect(projectDetails.status).toBe(200);
    const prjData = projectDetails.data?.data || projectDetails.data;
    expect(prjData.status).toBe('ARCHIVED');

    // 10. RESTORE the Project
    const restoreRes = await projectClient.restoreProject(projectId, pmToken);
    expect([200, 204]).toContain(restoreRes.status);

    // 11. Verify Project status is back to ACTIVE
    const restoredDetails = await projectClient.getProject(projectId, pmToken);
    expect(restoredDetails.status).toBe(200);
    const restoredData = restoredDetails.data?.data || restoredDetails.data;
    expect(restoredData.status).toBe('ACTIVE');

    // 12. Dev can resume work: update task status
    const resumeTask = await taskClient.updateTask(taskId, {
      title: 'Resumed Feature Task After Project Restore',
    }, devToken);
    expect([200, 204]).toContain(resumeTask.status);
  });
});
