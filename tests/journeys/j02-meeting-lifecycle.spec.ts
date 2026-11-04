import { test, expect } from '@playwright/test';
import { authClient, projectClient, meetingClient } from '../../src/api/index.js';

test.describe('Journey 2: Video Meeting Collaboration Lifecycle', () => {

  test('J-02: End-to-end meeting scheduling, LiveKit token issuance, multi-participant lifecycle, and meeting termination', async () => {
    test.setTimeout(60000);
    const runId = Date.now().toString(36) + Math.random().toString(36).substring(2, 6);

    const pmUser = {
      fullName: `PM ${runId}`,
      email: `pm_j2_${runId}@taskpilot-test.com`,
      password: 'Password123!',
    };
    const devUser = {
      fullName: `Dev ${runId}`,
      email: `dev_j2_${runId}@taskpilot-test.com`,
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

    // 3. PM creates project
    const createPrj = await projectClient.createProject({
      name: `Meeting Journey Project ${runId}`,
      description: 'Project for meeting lifecycle verification',
    }, pmToken);
    expect([200, 201]).toContain(createPrj.status);
    const projectId = createPrj.data?.data?.id || createPrj.data?.id;
    const projectCode = createPrj.data?.data?.inviteCode || createPrj.data?.data?.projectCode || `PRJ-${projectId}`;

    // 4. Dev joins project
    await projectClient.joinProject(projectCode, devToken);

    // 5. PM schedules a video meeting
    const startTime = new Date(Date.now() + 3600000).toISOString();
    const meetingRes = await meetingClient.createMeeting(projectId, {
      title: `Sprint Retrospective & Sync ${runId}`,
      description: 'Quarterly alignment and demo session',
      scheduledStartTime: startTime,
    }, pmToken);
    expect([200, 201]).toContain(meetingRes.status);
    const meetingId = meetingRes.data?.data?.id || meetingRes.data?.id;
    expect(meetingId).toBeDefined();

    // 6. PM joins the meeting -> verifies LiveKit token generated
    const pmJoin = await meetingClient.joinMeeting(projectId, meetingId, pmToken);
    expect([200, 201]).toContain(pmJoin.status);
    const pmTokenData = pmJoin.data?.data?.token || pmJoin.data?.token;
    expect(pmTokenData).toBeDefined();

    // 7. Dev joins the meeting -> receives LiveKit token
    const devJoin = await meetingClient.joinMeeting(projectId, meetingId, devToken);
    expect([200, 201]).toContain(devJoin.status);
    const devTokenData = devJoin.data?.data?.token || devJoin.data?.token;
    expect(devTokenData).toBeDefined();

    // 8. Dev leaves the meeting
    const devLeave = await meetingClient.leaveMeeting(projectId, meetingId, devToken);
    expect([200, 204]).toContain(devLeave.status);

    // 9. PM ends the meeting -> transitions status to ENDED
    const pmEnd = await meetingClient.endMeeting(projectId, meetingId, pmToken);
    expect(pmEnd.status).toBe(200);

    // 10. Verify meeting status is now ENDED
    const finalMeetings = await meetingClient.getMeetings(projectId, pmToken);
    const mList = finalMeetings.data?.data || finalMeetings.data || [];
    const thisMeeting = mList.find((m: any) => m.id === meetingId);
    expect(thisMeeting.status).toBe('ENDED');

    // 11. Rejoin after meeting end is rejected with 400
    const devRejoin = await meetingClient.joinMeeting(projectId, meetingId, devToken);
    expect(devRejoin.status).toBe(400);

    // Cleanup
    await projectClient.deleteProject(projectId, pmToken);
  });

});
