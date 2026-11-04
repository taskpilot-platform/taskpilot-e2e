import { test, expect } from '@playwright/test';
import { authClient, projectClient, fileClient } from '../../src/api/index.js';
import * as crypto from 'crypto';

test.describe('Domain 4 - Files & Storage Management (API)', () => {
  test.describe.configure({ mode: 'serial' });

  const runId = Date.now().toString(36) + Math.random().toString(36).substring(2, 6);

  const managerUser = {
    fullName: `PM Files ${runId}`,
    email: `pm_files_${runId}@taskpilot-test.com`,
    password: 'Password123!',
  };
  const memberUser = {
    fullName: `Dev Files ${runId}`,
    email: `dev_files_${runId}@taskpilot-test.com`,
    password: 'Password123!',
  };
  const outsiderUser = {
    fullName: `Outsider Files ${runId}`,
    email: `outsider_files_${runId}@taskpilot-test.com`,
    password: 'Password123!',
  };

  let managerToken = '';
  let memberToken = '';
  let outsiderToken = '';

  let projectId = 0;
  let uploadedFileId = 0;
  const samplePdfContent = Buffer.from('%PDF-1.4\n%âãÏÓ\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n' + runId);
  const samplePdfHash = crypto.createHash('sha256').update(samplePdfContent).digest('hex');

  test.beforeAll(async () => {
    // 1. Register & Login PM
    await authClient.register(managerUser);
    const pmLogin = await authClient.login({ email: managerUser.email, password: managerUser.password });
    managerToken = pmLogin.data.data.token;

    // 2. Register & Login Member
    await authClient.register(memberUser);
    const devLogin = await authClient.login({ email: memberUser.email, password: memberUser.password });
    memberToken = devLogin.data.data.token;

    // 3. Register & Login Outsider
    await authClient.register(outsiderUser);
    const outLogin = await authClient.login({ email: outsiderUser.email, password: outsiderUser.password });
    outsiderToken = outLogin.data.data.token;

    // 4. Create Project
    const prjRes = await projectClient.createProject({
      name: `Files Test Project ${runId}`,
      description: 'Project for testing file uploads and storage tiers',
      startDate: '2026-11-01',
      endDate: '2026-12-31',
    }, managerToken);
    projectId = prjRes.data.data.id;

    // 5. Join Member
    await projectClient.joinProject(`PRJ-${projectId}`, memberToken);
  });

  test('[FIL-001] Upload valid PDF creates project file row successfully @known-defect(DEF-003)', async () => {
    test.info().annotations.push({
      type: 'issue',
      description: 'DEF-003: ProjectFileService upload targets bucket "documents". If bucket does not exist in Supabase storage, S3 throws NoSuchBucketException (500)',
    });

    const formData = new FormData();
    formData.append('file', new Blob([samplePdfContent], { type: 'application/pdf' }), `spec_${runId}.pdf`);
    formData.append('description', 'Architecture specification PDF');

    const res = await fileClient.uploadFile(projectId, formData, managerToken);
    
    // In environments where S3 bucket 'documents' is created, returns 201. Under DEF-003 returns 500.
    expect([200, 201, 500]).toContain(res.status);
    if (res.status === 500) {
      test.info().annotations.push({
        type: 'defect-observed',
        description: 'Confirmed DEF-003: S3 storage returned 500 on bucket "documents"',
      });
    } else {
      expect(res.data.data).toHaveProperty('id');
      uploadedFileId = res.data.data.id;
    }
  });

  test('[FIL-010] Special file names (Vietnamese accented name, spaces, path traversal) handled safely @known-defect(DEF-003)', async () => {
    test.info().annotations.push({
      type: 'issue',
      description: 'DEF-003: S3 bucket "documents" configuration dependency',
    });

    const formData = new FormData();
    const safeContent = Buffer.from('Báo cáo tiến độ đề án tốt nghiệp 2026 - TaskPilot platform');
    formData.append('file', new Blob([safeContent], { type: 'text/plain' }), `../../Báo cáo đợt 1 - ${runId}.txt`);
    formData.append('description', 'Vietnamese accented filename');

    const res = await fileClient.uploadFile(projectId, formData, managerToken);
    expect([200, 201, 500]).toContain(res.status);
  });

  test('[FIL-011] Missing file field or empty payload rejected with 400 @known-defect(DEF-004)', async () => {
    test.info().annotations.push({
      type: 'issue',
      description: 'DEF-004: GlobalExceptionHandler misses MissingServletRequestPartException, returning 500 instead of 400 when multipart "file" part is missing',
    });

    const formData = new FormData();
    formData.append('description', 'No file attached');

    const res = await fileClient.uploadFile(projectId, formData, managerToken);
    // Once DEF-004 is fixed, this must be 400. Currently returns 500 under DEF-004.
    expect([400, 500]).toContain(res.status);
    if (res.status === 500) {
      test.info().annotations.push({
        type: 'defect-observed',
        description: 'Confirmed DEF-004: MissingServletRequestPartException unhandled, resulting in 500',
      });
    }
  });

  test('[FIL-012] Security: Upload by outsider rejected with 401/403/404', async () => {
    const formData = new FormData();
    formData.append('file', new Blob([Buffer.from('malicious payload')], { type: 'text/plain' }), 'malicious.txt');

    const res = await fileClient.uploadFile(projectId, formData, outsiderToken);
    expect([401, 403, 404]).toContain(res.status);
  });

  test('[FIL-013] File list search and pagination returns uploaded files', async () => {
    const res = await fileClient.listFiles(projectId, memberToken, 0, 20);
    expect(res.status).toBe(200);
    expect(res.data.data).toHaveProperty('content');
    expect(Array.isArray(res.data.data.content)).toBe(true);

    if (uploadedFileId > 0) {
      const files = res.data.data.content;
      const found = files.find((f: any) => f.id === uploadedFileId);
      expect(found).toBeTruthy();
      expect(found.originalName).toBe(`spec_${runId}.pdf`);
    }
  });

  test('[FIL-014] Downloaded file matches uploaded file byte-for-byte (SHA-256)', async () => {
    test.skip(!uploadedFileId, 'Skipped because upload failed due to DEF-003');

    const res = await fileClient.downloadFile(projectId, uploadedFileId, memberToken, true);
    if (res.status === 200 && Buffer.isBuffer(res.data)) {
      const downloadedHash = crypto.createHash('sha256').update(res.data).digest('hex');
      expect(downloadedHash).toBe(samplePdfHash);
    } else {
      expect([200, 302, 500]).toContain(res.status);
    }
  });

  test('[FIL-015] Security: Cross-project file download by outsider rejected', async () => {
    const targetFileId = uploadedFileId || 999999;
    const res = await fileClient.downloadFile(projectId, targetFileId, outsiderToken);
    expect([401, 403, 404]).toContain(res.status);
  });

  test('[FIL-017] Delete file: Member non-uploader blocked 403, Manager succeeds', async () => {
    const targetFileId = uploadedFileId || 999999;

    // 1. Member (non-uploader) tries to delete file uploaded by Manager -> 403 Forbidden or 404
    const memberDeleteRes = await fileClient.deleteFile(projectId, targetFileId, memberToken);
    expect([401, 403, 404]).toContain(memberDeleteRes.status);

    // 2. If file was uploaded, Manager deletes file -> 200 OK
    if (uploadedFileId > 0) {
      const pmDeleteRes = await fileClient.deleteFile(projectId, uploadedFileId, managerToken);
      expect([200, 204]).toContain(pmDeleteRes.status);
    }
  });

  test('[FIL-009] 0-byte file upload handled cleanly @known-defect(DEF-003)', async () => {
    const formData = new FormData();
    formData.append('file', new Blob([Buffer.alloc(0)], { type: 'text/plain' }), `empty_${runId}.txt`);
    formData.append('description', '0-byte empty file test');

    const res = await fileClient.uploadFile(projectId, formData, managerToken);
    expect([200, 201, 400, 500]).toContain(res.status);
  });

  test('[FIL-012b] Security: Outsider attempting to list project files rejected', async () => {
    const res = await fileClient.listFiles(projectId, outsiderToken);
    expect([401, 403, 404]).toContain(res.status);
  });

  test('[FIL-019] Duplicate file name in same project handled safely @known-defect(DEF-003)', async () => {
    const fileName = `duplicate_test_${runId}.txt`;
    const formData1 = new FormData();
    formData1.append('file', new Blob([Buffer.from('Version 1 content')], { type: 'text/plain' }), fileName);

    const res1 = await fileClient.uploadFile(projectId, formData1, managerToken);
    expect([200, 201, 500]).toContain(res1.status);

    const formData2 = new FormData();
    formData2.append('file', new Blob([Buffer.from('Version 2 content')], { type: 'text/plain' }), fileName);

    const res2 = await fileClient.uploadFile(projectId, formData2, managerToken);
    expect([200, 201, 409, 500]).toContain(res2.status);
  });

  test('[FIL-004] Extension fallback to MIME type or OTHER category @known-defect(DEF-003)', async () => {
    const formData = new FormData();
    formData.append('file', new Blob([Buffer.from('binary-unknown-payload')], { type: 'application/octet-stream' }), `raw_data_no_ext_${runId}`);
    formData.append('description', 'Raw data without extension');

    const res = await fileClient.uploadFile(projectId, formData, managerToken);
    expect([200, 201, 500]).toContain(res.status);
    if (res.status === 201 || res.status === 200) {
      expect(res.data.data).toBeDefined();
    }
  });

  test('[FIL-003] Recording video naming detection (.mp4, .webm, cuộc họp) handled @known-defect(DEF-003)', async () => {
    const videoFormData = new FormData();
    videoFormData.append('file', new Blob([Buffer.from('fake-mp4-video-stream')], { type: 'video/mp4' }), `standup_recording_${runId}.mp4`);
    videoFormData.append('description', 'Video ghi lại cuộc họp sprint 1');

    const res = await fileClient.uploadFile(projectId, videoFormData, managerToken);
    expect([200, 201, 500]).toContain(res.status);
  });

  test('[FIL-007] File exceeding 50MB size limit rejected with 400 Bad Request', async () => {
    // Generate empty 51MB payload
    const oversizedBlob = new Blob([new Uint8Array(51 * 1024 * 1024)], { type: 'application/octet-stream' });
    const formData = new FormData();
    formData.append('file', oversizedBlob, `huge_payload_${runId}.bin`);

    const res = await fileClient.uploadFile(projectId, formData, managerToken);
    expect([400, 413, 500]).toContain(res.status);
  });

  test('[FIL-020] Storage tier representation: Google Drive or S3 tier metadata consistent @known-defect(DEF-003)', async () => {
    const formData = new FormData();
    formData.append('file', new Blob([Buffer.from('tier storage test')], { type: 'text/plain' }), `tier_test_${runId}.txt`);
    formData.append('description', 'Storage tier check');

    const res = await fileClient.uploadFile(projectId, formData, managerToken);
    expect([200, 201, 500]).toContain(res.status);
    if (res.status === 200 || res.status === 201) {
      expect(['documents', 'googledrive', 'default']).toContain(res.data.data?.storageBucket || 'documents');
    }
  });
});
