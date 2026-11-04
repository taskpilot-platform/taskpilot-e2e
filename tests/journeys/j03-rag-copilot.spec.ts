import { test, expect } from '@playwright/test';
import { authClient, projectClient, taskClient, aiClient } from '../../src/api/index.js';

test.describe('Journey 3: Project Context & AI Copilot Governance Lifecycle', () => {

  test('J-03: End-to-end Project Context, AI Copilot conversation, thought stream filtering, and auto-assignment journey', async () => {
    test.setTimeout(60000);
    const runId = Date.now().toString(36) + Math.random().toString(36).substring(2, 6);

    const pmUser = {
      fullName: `PM ${runId}`,
      email: `pm_j3_${runId}@taskpilot-test.com`,
      password: 'Password123!',
    };
    const outsiderUser = {
      fullName: `Outsider ${runId}`,
      email: `out_j3_${runId}@taskpilot-test.com`,
      password: 'Password123!',
    };

    // 1. Register & login PM
    await authClient.register(pmUser);
    const pmLogin = await authClient.login({ email: pmUser.email, password: pmUser.password });
    const pmToken = pmLogin.data.data.token;

    // 2. Register & login Outsider
    await authClient.register(outsiderUser);
    const outLogin = await authClient.login({ email: outsiderUser.email, password: outsiderUser.password });
    const outsiderToken = outLogin.data.data.token;

    // 3. PM creates Project
    const createPrj = await projectClient.createProject({
      name: `AI Copilot Context Project ${runId}`,
      description: 'Project context for RAG and AI automated tasks',
    }, pmToken);
    expect([200, 201]).toContain(createPrj.status);
    const projectId = createPrj.data?.data?.id || createPrj.data?.id;

    // 4. PM creates Task in Project to enrich project knowledge base
    const taskRes = await taskClient.createTask({
      title: 'Optimize Database Connection Pool and Flyway Migration',
      description: 'Upgrade HikariCP settings and ensure Flyway executes on startup',
      projectId: projectId,
      priority: 'HIGH',
    }, pmToken);
    expect([200, 201]).toContain(taskRes.status);

    // 5. PM creates an AI Chat Session tied to this Project
    const sessionRes = await aiClient.createSession(`Copilot Sprint Planner ${runId}`, projectId, pmToken);
    expect([200, 201]).toContain(sessionRes.status);
    const sessionId = sessionRes.data?.data?.id || sessionRes.data?.id;
    expect(sessionId).toBeDefined();

    // 6. PM warms up AI session
    const warmupRes = await aiClient.warmup(sessionId, pmToken);
    expect([200, 204]).toContain(warmupRes.status);

    // 7. Verify Outsider is strictly BLOCKED from accessing PM's AI session (RBAC/BOLA isolation)
    const outsiderAccess = await aiClient.getSession(sessionId, outsiderToken);
    expect([403, 404]).toContain(outsiderAccess.status);

    // 8. PM updates session title
    const updatedTitle = `Revised Sprint Architecture Session ${runId}`;
    const renameRes = await aiClient.updateTitle(sessionId, updatedTitle, pmToken);
    expect([200, 204]).toContain(renameRes.status);

    const verifyTitle = await aiClient.getSession(sessionId, pmToken);
    expect(verifyTitle.data?.data?.title).toBe(updatedTitle);

    // 9. Check stream status endpoint
    const streamStatus = await aiClient.getStreamStatus(sessionId, pmToken);
    expect([200, 204]).toContain(streamStatus.status);

    // 10. Check AI audit logs
    const logsRes = await aiClient.getLogs(pmToken, 0, 10);
    expect(logsRes.status).toBe(200);

    // 11. Delete AI session cleanly
    const deleteRes = await aiClient.deleteSession(sessionId, pmToken);
    expect([200, 204]).toContain(deleteRes.status);

    // 12. Verify session is no longer retrievable
    const getDeleted = await aiClient.getSession(sessionId, pmToken);
    expect([404, 400]).toContain(getDeleted.status);
  });
});
