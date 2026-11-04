import { test, expect } from '@playwright/test';
import { authClient, projectClient, taskClient, chatClient, meetingClient } from '../../src/api/index.js';
import { api } from '../../src/api/http.js';

test.describe('Journey 4: Attacker Campaign & Penetration Security Auditing', () => {

  test('J-04: Comprehensive adversarial penetration campaign against TaskPilot boundary APIs', async () => {
    test.setTimeout(60000);
    const runId = Date.now().toString(36) + Math.random().toString(36).substring(2, 6);

    const pmUser = {
      fullName: `PM ${runId}`,
      email: `pm_j4_${runId}@taskpilot-test.com`,
      password: 'Password123!',
    };
    const attackerUser = {
      fullName: `Attacker ${runId}`,
      email: `attacker_j4_${runId}@taskpilot-test.com`,
      password: 'Password123!',
    };

    // 1. Register & login PM
    await authClient.register(pmUser);
    const pmLogin = await authClient.login({ email: pmUser.email, password: pmUser.password });
    const pmToken = pmLogin.data.data.token;

    // 2. Register & login Attacker
    await authClient.register(attackerUser);
    const attackerLogin = await authClient.login({ email: attackerUser.email, password: attackerUser.password });
    const attackerToken = attackerLogin.data.data.token;

    // 3. PM creates a fortress project
    const createPrj = await projectClient.createProject({
      name: `Secure Fortress Project ${runId}`,
      description: 'Project under active security penetration testing',
    }, pmToken);
    expect([200, 201]).toContain(createPrj.status);
    const projectId = createPrj.data?.data?.id || createPrj.data?.id;

    // PM creates a task in this project
    const taskRes = await taskClient.createTask({
      title: 'Confidential Strategy Task',
      description: 'Sensitive executive deliverables',
      projectId: projectId,
    }, pmToken);
    const taskId = taskRes.data?.data?.id || taskRes.data?.id;

    // PM schedules a meeting in this project
    const meetingRes = await meetingClient.createMeeting(projectId, {
      title: 'Confidential Strategy Meeting',
      scheduledStartTime: new Date(Date.now() + 3600000).toISOString(),
    }, pmToken);
    const meetingId = meetingRes.data?.data?.id || meetingRes.data?.id;

    // --- VECTOR 1: JWT Signature Tampering & None Algorithm ---
    // A. alg:none attack
    const headerNone = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payloadNone = Buffer.from(JSON.stringify({ sub: 'admin@taskpilot.io', role: 'ADMIN', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    const noneToken = `${headerNone}.${payloadNone}.`;
    const algNoneRes = await api.get('/v1/projects/my', { token: noneToken });
    expect([401, 403]).toContain(algNoneRes.status);

    // B. Tampered signature attack
    const tamperedToken = `${pmToken.substring(0, pmToken.lastIndexOf('.'))}.deadbeefdeadbeef`;
    const tamperedRes = await api.get('/v1/projects/my', { token: tamperedToken });
    expect([401, 403]).toContain(tamperedRes.status);

    // --- VECTOR 2: Broken Object Level Authorization (BOLA) Sweeps ---
    // Outsider/attacker attempts to read PM project details
    const bolaProjectRes = await projectClient.getProject(projectId, attackerToken);
    expect([403, 404]).toContain(bolaProjectRes.status);

    // Attacker attempts to read task details
    const bolaTaskRes = await taskClient.getTask(taskId, attackerToken);
    expect([403, 404]).toContain(bolaTaskRes.status);

    // Attacker attempts to read meeting list
    const bolaMeetingRes = await meetingClient.getMeetings(projectId, attackerToken);
    expect([403, 404]).toContain(bolaMeetingRes.status);

    // --- VECTOR 3: Unauthorized Write & Modification (Privilege Escalation) ---
    // Attacker attempts to rename PM project
    const renameRes = await projectClient.updateProject(projectId, {
      name: 'Hacked Project Name',
    }, attackerToken);
    expect([403, 404]).toContain(renameRes.status);

    // Attacker attempts to create a task in PM project
    const unauthorizedTask = await taskClient.createTask({
      title: 'Injected Backdoor Task',
      description: 'Malicious payload injection',
      projectId: projectId,
    }, attackerToken);
    expect([403, 404]).toContain(unauthorizedTask.status);

    // Attacker attempts to post chat message
    const chatHijack = await chatClient.sendMessage(projectId, {
      content: 'Phishing attack link: https://malicious-site.example.com',
    }, attackerToken);
    expect([403, 404]).toContain(chatHijack.status);

    // Attacker attempts to acquire LiveKit token for private meeting
    const tokenTheft = await meetingClient.joinMeeting(projectId, meetingId, attackerToken);
    expect([403, 404]).toContain(tokenTheft.status);

    // Attacker attempts to delete the project
    const destroyRes = await projectClient.deleteProject(projectId, attackerToken);
    expect([403, 404]).toContain(destroyRes.status);

    // Verification: Fortress project remains intact, unmodified, and uncompromised
    const verifyPrj = await projectClient.getProject(projectId, pmToken);
    const pData = verifyPrj.data?.data || verifyPrj.data;
    expect(pData.name).toBe(`Secure Fortress Project ${runId}`);

    // Cleanup
    await projectClient.deleteProject(projectId, pmToken);
  });

});
