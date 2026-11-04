import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

export interface E2EConfig {
  target: 'local' | 'ci' | 'staging';
  baseUrl: string;
  apiUrl: string;
  backendUrl: string;
  wsUrl: string;
  db: {
    host?: string;
    port?: number;
    name?: string;
    user?: string;
    password?: string;
    ssl: boolean;
    connectionString?: string;
  };
  llmMode: 'mock' | 'live';
  llmPort: number;
  runId: string;
}

const target = (process.env.E2E_TARGET || 'staging') as 'local' | 'ci' | 'staging';
const allowRemoteDb = process.env.E2E_ALLOW_REMOTE_DB === '1' || process.env.E2E_ALLOW_REMOTE_DB === 'true';

const dbHost = process.env.E2E_DB_HOST || 'aws-1-ap-southeast-1.pooler.supabase.com';
const isRemoteSupabase = dbHost.includes('supabase.co') || dbHost.includes('supabase.in');

// Safety Rail: Refuse connection to remote Supabase DB unless target is staging and explicitly approved
if (isRemoteSupabase && target !== 'staging' && !allowRemoteDb) {
  throw new Error(
    `[SAFETY RAIL ACTIVATED] E2E test suite refused to run against remote host "${dbHost}" with target="${target}". ` +
    `Only local/CI database instances are permitted unless E2E_TARGET=staging and E2E_ALLOW_REMOTE_DB=1.`
  );
}

const apiUrl = process.env.E2E_API_URL || 'https://taskpilot952476-taskpilot.hf.space/api';
const backendUrl = apiUrl.replace(/\/api\/?$/, '');

export const env: E2EConfig = {
  target,
  baseUrl: process.env.E2E_BASE_URL || 'https://taskpilot-platform.netlify.app',
  apiUrl,
  backendUrl,
  wsUrl: process.env.E2E_WS_URL || 'wss://taskpilot952476-taskpilot.hf.space/ws/chat',
  db: {
    host: dbHost,
    port: parseInt(process.env.E2E_DB_PORT || '443', 10),
    name: process.env.E2E_DB_NAME || 'postgres',
    user: process.env.E2E_DB_USER || 'postgres.vbuvggybjjnotyxtbtnw',
    password: process.env.E2E_DB_PASSWORD || '***REMOVED***',
    ssl: process.env.E2E_DB_SSL !== 'false',
    connectionString: process.env.E2E_DB_URL,
  },
  llmMode: (process.env.E2E_LLM_MODE || 'mock') as 'mock' | 'live',
  llmPort: parseInt(process.env.E2E_LLM_MOCK_PORT || '4010', 10),
  runId: process.env.E2E_RUN_ID || `e2e_${Date.now().toString(36)}`,
};
