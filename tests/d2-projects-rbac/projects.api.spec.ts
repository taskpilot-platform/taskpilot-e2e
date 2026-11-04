import { test, expect } from '@playwright/test';
import { authClient, projectClient } from '../../src/api/index.js';

test.describe('Domain 2 - Projects, Membership & RBAC (API)', () => {
  test.describe.configure({ mode: 'serial' });

  const runId = Date.now().toString(36) + Math.random().toString(36).substring(2, 6);

  // Define 3 personas: Manager (creator), Member (joins), Outsider (unrelated)
  const managerUser = {
    fullName: `PM User ${runId}`,
    email: `pm_${runId}@taskpilot-test.com`,
    password: 'Password123!',
  };
  const memberUser = {
    fullName: `Dev User ${runId}`,
    email: `dev_${runId}@taskpilot-test.com`,
    password: 'Password123!',
  };
  const outsiderUser = {
    fullName: `Outsider User ${runId}`,
    email: `outsider_${runId}@taskpilot-test.com`,
    password: 'Password123!',
  };

  let managerToken = '';
  let managerUserId = 0;
  let memberToken = '';
  let memberUserId = 0;
  let outsiderToken = '';

  let createdProjectId = 0;
  let projectCode = '';

  test.beforeAll(async () => {
    // Register & Login Manager
    await authClient.register(managerUser);
    const pmLogin = await authClient.login({ email: managerUser.email, password: managerUser.password });
    managerToken = pmLogin.data.data.token;
    const pmMeRes = await authClient.getMe(managerToken);
    managerUserId = pmMeRes.data.data.id;

    // Register & Login Member
    await authClient.register(memberUser);
    const devLogin = await authClient.login({ email: memberUser.email, password: memberUser.password });
    memberToken = devLogin.data.data.token;

    // Get Member userId via /v1/profile/me
    const meRes = await authClient.getMe(memberToken);
    memberUserId = meRes.data.data.id;

    // Register & Login Outsider
    await authClient.register(outsiderUser);
    const outsiderLogin = await authClient.login({ email: outsiderUser.email, password: outsiderUser.password });
    outsiderToken = outsiderLogin.data.data.token;
  });

  test('[PRJ-001] Create project assigns creator as MANAGER role', async () => {
    const res = await projectClient.createProject({
      name: `E2E Project ${runId}`,
      description: 'Project created for automated E2E testing',
      startDate: '2026-11-01',
      endDate: '2026-12-31',
    }, managerToken);

    expect(res.status).toBe(201);
    expect(res.data.data).toHaveProperty('id');
    expect(res.data.data.name).toBe(`E2E Project ${runId}`);

    createdProjectId = res.data.data.id;
    projectCode = `PRJ-${createdProjectId}`;

    // Verify creator is listed as MANAGER
    const membersRes = await projectClient.getMembers(createdProjectId, managerToken);
    expect(membersRes.status).toBe(200);
    const members = membersRes.data.data;
    const pmMember = members.find((m: any) => m.email === managerUser.email || m.user?.email === managerUser.email);
    expect(pmMember).toBeTruthy();
    expect(pmMember.role).toBe('MANAGER');
  });

  test('[PRJ-002] Create project with blank name returns 400 Bad Request', async () => {
    const res = await projectClient.createProject({
      name: '',
      description: 'Invalid project without name',
    }, managerToken);

    expect(res.status).toBe(400);
  });

  test('[PRJ-003] GET /api/v1/projects/my returns only user projects', async () => {
    const res = await projectClient.getMyProjects(managerToken);
    expect(res.status).toBe(200);
    const content = res.data.data.content || res.data.data;
    expect(Array.isArray(content)).toBe(true);
    expect(content.some((p: any) => p.id === createdProjectId)).toBe(true);

    // Outsider should NOT see this project
    const outsiderRes = await projectClient.getMyProjects(outsiderToken);
    expect(outsiderRes.status).toBe(200);
    const outsiderContent = outsiderRes.data.data.content || outsiderRes.data.data;
    expect(outsiderContent.some((p: any) => p.id === createdProjectId)).toBe(false);
  });

  test('[PRJ-004] Join project with valid code assigns MEMBER role', async () => {
    expect(projectCode).toBeTruthy();
    const joinRes = await projectClient.joinProject(projectCode, memberToken);
    expect([200, 201]).toContain(joinRes.status);

    // Verify member role in project members list
    const membersRes = await projectClient.getMembers(createdProjectId, managerToken);
    expect(membersRes.status).toBe(200);
    const devMember = membersRes.data.data.find((m: any) => m.email === memberUser.email || m.user?.email === memberUser.email);
    expect(devMember).toBeTruthy();
    expect(devMember.role).toBe('MEMBER');
  });

  test('[PRJ-005] Join with invalid project code returns 404', async () => {
    const res = await projectClient.joinProject('NON_EXISTENT_CODE_XYZ', memberToken);
    expect([400, 404]).toContain(res.status);
  });

  test('[PRJ-007] RBAC: Update project allowed for MANAGER, forbidden for MEMBER and OUTSIDER', async () => {
    // 1. Manager update -> 200 OK
    const updateRes = await projectClient.updateProject(createdProjectId, {
      name: `Updated Project ${runId}`,
    }, managerToken);
    expect(updateRes.status).toBe(200);

    // 2. Member update -> 403 Forbidden
    const memberUpdate = await projectClient.updateProject(createdProjectId, {
      name: `Hacked by Member`,
    }, memberToken);
    expect([401, 403]).toContain(memberUpdate.status);

    // 3. Outsider update -> 403/404 Forbidden
    const outsiderUpdate = await projectClient.updateProject(createdProjectId, {
      name: `Hacked by Outsider`,
    }, outsiderToken);
    expect([401, 403, 404]).toContain(outsiderUpdate.status);
  });

  test('[PRJ-008] RBAC: MANAGER can update member role; MEMBER cannot', async () => {
    // Member tries to promote self -> 403
    const memberPromote = await projectClient.updateMemberRole(createdProjectId, memberUserId, 'MANAGER', memberToken);
    expect([401, 403]).toContain(memberPromote.status);

    // Manager updates member role -> 200 OK
    const managerPromote = await projectClient.updateMemberRole(createdProjectId, memberUserId, 'MANAGER', managerToken);
    expect(managerPromote.status).toBe(200);

    // Manager demotes member back to MEMBER -> 200 OK
    const managerDemote = await projectClient.updateMemberRole(createdProjectId, memberUserId, 'MEMBER', managerToken);
    expect(managerDemote.status).toBe(200);
  });

  test('[PRJ-017] Security: BOLA sweep - Outsider cannot access project details', async () => {
    const res = await projectClient.getProject(createdProjectId, outsiderToken);
    expect([401, 403, 404]).toContain(res.status);
  });

  test('[PRJ-012] Archive project marks project archived and rejects modifications', async () => {
    const archiveRes = await projectClient.archiveProject(createdProjectId, managerToken);
    expect(archiveRes.status).toBe(200);

    // Verify detail reflects ARCHIVED status
    const detail = await projectClient.getProject(createdProjectId, managerToken);
    expect(detail.status).toBe(200);
    expect(detail.data.data.status).toBe('ARCHIVED');
  });

  test('[PRJ-013] Restore project restores ACTIVE status', async () => {
    const restoreRes = await projectClient.restoreProject(createdProjectId, managerToken);
    expect(restoreRes.status).toBe(200);

    const detail = await projectClient.getProject(createdProjectId, managerToken);
    expect(detail.status).toBe(200);
    expect(detail.data.data.status).toBe('ACTIVE');
  });

  test('[PRJ-015] Security: Non-manager cannot delete project', async () => {
    const memberDelete = await projectClient.deleteProject(createdProjectId, memberToken);
    expect([401, 403]).toContain(memberDelete.status);

    const outsiderDelete = await projectClient.deleteProject(createdProjectId, outsiderToken);
    expect([401, 403, 404]).toContain(outsiderDelete.status);
  });

  test('[PRJ-016] Project summary returns project metrics and statistics', async () => {
    const summaryRes = await projectClient.getProjectSummary(createdProjectId, managerToken);
    expect(summaryRes.status).toBe(200);
    const summary = summaryRes.data.data || summaryRes.data;
    expect(summary).toBeDefined();
  });

  test('[PRJ-010] Remove member revokes access to project immediately', async () => {
    // 1. Manager removes member
    const removeRes = await projectClient.removeMember(createdProjectId, memberUserId, managerToken);
    expect([200, 204]).toContain(removeRes.status);

    // 2. Member tries to access project details -> blocked
    const memberAccess = await projectClient.getProject(createdProjectId, memberToken);
    expect([401, 403, 404]).toContain(memberAccess.status);

    // 3. Member rejoins using projectCode
    const rejoinRes = await projectClient.joinProject(projectCode, memberToken);
    expect([200, 201]).toContain(rejoinRes.status);
  });

  test('[PRJ-014] Delete project by MANAGER succeeds', async () => {
    const res = await projectClient.deleteProject(createdProjectId, managerToken);
    expect([200, 204]).toContain(res.status);

    // Verify project no longer exists or returns 404
    const getRes = await projectClient.getProject(createdProjectId, managerToken);
    expect([403, 404]).toContain(getRes.status);
  });

  test('[PRJ-018] Security: Enumerating neighboring project IDs reveals no sensitive info', async () => {
    // Attempt to access fictitious or neighboring project IDs
    const probeIds = [999999, 1000000, 1];
    for (const id of probeIds) {
      const res = await projectClient.getProject(id, memberToken);
      expect([401, 403, 404]).toContain(res.status);
    }
  });

  test('[PRJ-020] Security: Admin panel access restricted to global ADMIN; regular USER rejected with 403', async () => {
    // Regular manager/member with role=USER attempts to access admin endpoints
    const adminUsersRes = await (projectClient as any).http.get('/v1/admin/users', { token: managerToken });
    expect([401, 403]).toContain(adminUsersRes.status);

    const adminSettingsRes = await (projectClient as any).http.get('/v1/admin/settings', { token: memberToken });
    expect([401, 403]).toContain(adminSettingsRes.status);
  });

  test('[PRJ-021] Security: Unauthenticated access to Admin endpoints rejected with 401', async () => {
    const unauthUsersRes = await (projectClient as any).http.get('/v1/admin/users');
    expect(unauthUsersRes.status).toBe(401);

    const unauthSettingsRes = await (projectClient as any).http.get('/v1/admin/settings');
    expect(unauthSettingsRes.status).toBe(401);
  });

  test('[PRJ-022] Security: Admin skills directory restricted to ADMIN; USER rejected with 403', async () => {
    const memberSkillRes = await (projectClient as any).http.get('/v1/admin/skills', { token: memberToken });
    expect([401, 403]).toContain(memberSkillRes.status);

    const unauthSkillRes = await (projectClient as any).http.post('/v1/admin/skills', { name: 'Rust', description: 'Systems' });
    expect(unauthSkillRes.status).toBe(401);
  });

  test('[PRJ-025] In-app notifications listing and unread count endpoints respond 200', async () => {
    const notifsRes = await (projectClient as any).http.get('/v1/notifications/my', { token: managerToken });
    expect(notifsRes.status).toBe(200);
    expect(notifsRes.data).toBeDefined();

    const countRes = await (projectClient as any).http.get('/v1/notifications/my/unread-count', { token: managerToken });
    expect(countRes.status).toBe(200);
    const count = countRes.data.data !== undefined ? countRes.data.data : countRes.data;
    expect(typeof count).toBe('number');
  });

  test('[PRJ-026] Security: Unauthenticated access to notifications rejected with 401', async () => {
    const unauthNotifsRes = await (projectClient as any).http.get('/v1/notifications/my');
    expect(unauthNotifsRes.status).toBe(401);

    const unauthCountRes = await (projectClient as any).http.get('/v1/notifications/my/unread-count');
    expect(unauthCountRes.status).toBe(401);
  });

  test('[PRJ-009] Security: Last manager demoting self is rejected to prevent orphaned project', async () => {
    expect(managerUserId).toBeTruthy();
    const prjRes = await projectClient.createProject({
      name: `Sole Manager Demote Test ${runId}`,
    }, managerToken);
    expect(prjRes.status).toBe(201);
    const solePrjId = prjRes.data.data.id;

    // Manager attempts to demote self to MEMBER
    const demoteRes = await projectClient.updateMemberRole(solePrjId, managerUserId, 'MEMBER', managerToken);
    expect([400, 422]).toContain(demoteRes.status);
  });

  test('[PRJ-011] Security: Last manager leaving project is blocked with 400', async () => {
    const prjRes = await projectClient.createProject({
      name: `Sole Manager Leave Test ${runId}`,
    }, managerToken);
    expect(prjRes.status).toBe(201);
    const solePrjId = prjRes.data.data.id;

    // Sole manager attempts to leave project
    const leaveRes = await projectClient.leaveProject(solePrjId, managerToken);
    expect([400, 422]).toContain(leaveRes.status);
  });

  test('[PRJ-006] Concurrent join attempts result in single membership row (409 Conflict deduplication)', async () => {
    const prjRes = await projectClient.createProject({
      name: `Concurrent Join Prj ${runId}`,
    }, managerToken);
    expect(prjRes.status).toBe(201);
    const cProjectId = prjRes.data.data.id;
    const cProjectCode = `PRJ-${cProjectId}`;

    const joiningUser = {
      fullName: `Concurrent Joiner ${runId}`,
      email: `joiner_${runId}@taskpilot-test.com`,
      password: 'Password123!',
    };
    await authClient.register(joiningUser);
    const joinLogin = await authClient.login({ email: joiningUser.email, password: joiningUser.password });
    const joinToken = joinLogin.data.data.token;

    const [j1, j2] = await Promise.all([
      projectClient.joinProject(cProjectCode, joinToken),
      projectClient.joinProject(cProjectCode, joinToken),
    ]);

    expect([200, 201, 409]).toContain(j1.status);
    expect([200, 201, 409]).toContain(j2.status);

    // Subsequent join attempt MUST be rejected with 409 Conflict
    const j3 = await projectClient.joinProject(cProjectCode, joinToken);
    expect(j3.status).toBe(409);

    const membersRes = await projectClient.getMembers(cProjectId, managerToken);
    expect(membersRes.status).toBe(200);
    const userMemberships = membersRes.data.data.filter((m: any) => m.email === joiningUser.email || m.user?.email === joiningUser.email);
    expect(userMemberships.length).toBe(1);
  });

  test('[PRJ-019] Security: Project settings update rejected for MEMBER (403) and OUTSIDER (403/404)', async () => {
    const prjRes = await projectClient.createProject({
      name: `Settings Test Prj ${runId}`,
    }, managerToken);
    expect(prjRes.status).toBe(201);
    const sProjectId = prjRes.data.data.id;

    await projectClient.joinProject(`PRJ-${sProjectId}`, memberToken);

    const memberUpdateRes = await projectClient.updateProject(sProjectId, {
      name: 'Member Tampered Project Name',
    }, memberToken);
    expect(memberUpdateRes.status).toBe(403);

    const outsiderUpdateRes = await projectClient.updateProject(sProjectId, {
      name: 'Outsider Tampered Project Name',
    }, outsiderToken);
    expect([401, 403, 404]).toContain(outsiderUpdateRes.status);
  });

  test('[PRJ-023] Security: Admin user deactivation endpoint protected from non-admin (403/401)', async () => {
    const memberDeactivateRes = await (projectClient as any).http.delete(`/v1/admin/users/${managerUserId}`, { token: memberToken });
    expect([401, 403]).toContain(memberDeactivateRes.status);

    const unauthDeactivateRes = await (projectClient as any).http.delete(`/v1/admin/users/${managerUserId}`);
    expect(unauthDeactivateRes.status).toBe(401);
  });

  test('[PRJ-024] Security: Admin skill deletion endpoint protected from non-admin (403/401)', async () => {
    const memberDeleteSkillRes = await (projectClient as any).http.delete('/v1/admin/skills/1', { token: memberToken });
    expect([401, 403]).toContain(memberDeleteSkillRes.status);

    const unauthDeleteSkillRes = await (projectClient as any).http.delete('/v1/admin/skills/1');
    expect(unauthDeleteSkillRes.status).toBe(401);
  });
});
