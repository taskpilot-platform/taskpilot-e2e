import { env } from '../config/env.js';

export interface PersonaCredentials {
  email: string;
  password: string;
  globalRole: 'ADMIN' | 'USER';
  projectRole?: 'MANAGER' | 'MEMBER';
}

export const PERSONAS: Record<string, PersonaCredentials> = {
  admin: {
    email: `admin_${env.runId}@taskpilot-test.internal`,
    password: 'Password123!',
    globalRole: 'ADMIN',
  },
  manager: {
    email: `manager_${env.runId}@taskpilot-test.internal`,
    password: 'Password123!',
    globalRole: 'USER',
    projectRole: 'MANAGER',
  },
  dev1: {
    email: `dev1_${env.runId}@taskpilot-test.internal`,
    password: 'Password123!',
    globalRole: 'USER',
    projectRole: 'MEMBER',
  },
  dev2: {
    email: `dev2_${env.runId}@taskpilot-test.internal`,
    password: 'Password123!',
    globalRole: 'USER',
    projectRole: 'MEMBER',
  },
  outsider: {
    email: `outsider_${env.runId}@taskpilot-test.internal`,
    password: 'Password123!',
    globalRole: 'USER',
  },
  attacker: {
    email: `attacker_${env.runId}@taskpilot-test.internal`,
    password: 'Password123!',
    globalRole: 'USER',
  },
  deactivated: {
    email: `deactivated_${env.runId}@taskpilot-test.internal`,
    password: 'Password123!',
    globalRole: 'USER',
  },
};
