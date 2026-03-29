import { Client } from '@notionhq/client';
import { supabaseService } from './supabase-client';
import { NotionClient } from './notion-client';

interface NotionCredentials {
  api_key: string;
  database_id: string;
}

function encryptCredentials(credentials: NotionCredentials): string {
  return Buffer.from(JSON.stringify(credentials)).toString('base64');
}

function decryptCredentials(encrypted: string): NotionCredentials {
  return JSON.parse(Buffer.from(encrypted, 'base64').toString('utf-8'));
}

class UserNotionService {
  private clients = new Map<string, { client: Client; databaseId: string; expiresAt: number }>();
  private TTL = 5 * 60 * 1000;

  async getNotionClient(userId: string): Promise<{ client: Client; databaseId: string } | null> {
    const cached = this.clients.get(userId);
    if (cached && cached.expiresAt > Date.now()) {
      return { client: cached.client, databaseId: cached.databaseId };
    }

    const admin = supabaseService.getAdminClient();
    if (!admin) return null;

    const { data, error } = await admin
      .from('user_integrations')
      .select('*')
      .eq('user_id', userId)
      .eq('provider', 'notion')
      .eq('status', 'active')
      .single();

    if (error || !data) return null;

    const encryptedData = data.encrypted_credentials?.data;
    if (!encryptedData) return null;

    const credentials = decryptCredentials(encryptedData);
    const client = new Client({ auth: credentials.api_key });

    this.clients.set(userId, {
      client,
      databaseId: credentials.database_id,
      expiresAt: Date.now() + this.TTL,
    });

    return { client, databaseId: credentials.database_id };
  }

  async connectNotion(userId: string, apiKey: string, databaseId: string): Promise<{ success: boolean; error?: string }> {
    const testResult = await this.testConnection(apiKey, databaseId);
    if (!testResult.success) {
      return { success: false, error: testResult.error || 'Connection test failed' };
    }

    const admin = supabaseService.getAdminClient();
    if (!admin) return { success: false, error: 'Admin client not available' };

    const encrypted = encryptCredentials({ api_key: apiKey, database_id: databaseId });

    const { error } = await admin
      .from('user_integrations')
      .upsert({
        user_id: userId,
        provider: 'notion',
        encrypted_credentials: { data: encrypted },
        config: { database_title: testResult.databaseTitle },
        status: 'active',
        last_synced_at: new Date().toISOString(),
        error_message: null,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id,provider' });

    if (error) return { success: false, error: error.message };

    this.clients.delete(userId);
    return { success: true };
  }

  async disconnectNotion(userId: string): Promise<boolean> {
    const admin = supabaseService.getAdminClient();
    if (!admin) return false;

    const { error } = await admin
      .from('user_integrations')
      .update({ status: 'revoked', updated_at: new Date().toISOString() })
      .eq('user_id', userId)
      .eq('provider', 'notion');

    this.clients.delete(userId);
    return !error;
  }

  async getIntegrationStatus(userId: string): Promise<{ connected: boolean; status?: string; lastSynced?: string; databaseTitle?: string }> {
    const admin = supabaseService.getAdminClient();
    if (!admin) return { connected: false };

    const { data, error } = await admin
      .from('user_integrations')
      .select('status, last_synced_at, config')
      .eq('user_id', userId)
      .eq('provider', 'notion')
      .single();

    if (error || !data) return { connected: false };

    return {
      connected: data.status === 'active',
      status: data.status,
      lastSynced: data.last_synced_at,
      databaseTitle: data.config?.database_title,
    };
  }

  async testConnection(apiKey: string, databaseId: string): Promise<{ success: boolean; databaseTitle?: string; error?: string }> {
    try {
      const client = new Client({ auth: apiKey });
      const database = await client.databases.retrieve({ database_id: databaseId });
      const title = (database as any).title?.[0]?.plain_text || 'Untitled';
      return { success: true, databaseTitle: title };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to connect to Notion' };
    }
  }

  hasGlobalFallback(): boolean {
    return Boolean(process.env.NOTION_API_KEY);
  }

  getGlobalClient(): { client: Client; databaseId: string } | null {
    const apiKey = process.env.NOTION_API_KEY;
    const databaseId = process.env.NOTION_DATABASE_ID;
    if (!apiKey || !databaseId) return null;
    return { client: new Client({ auth: apiKey }), databaseId };
  }

  async getClientForUser(userId: string): Promise<{ client: Client; databaseId: string } | null> {
    const userClient = await this.getNotionClient(userId);
    if (userClient) return userClient;
    return this.getGlobalClient();
  }

  async getNotionClientInstanceForUser(userId: string): Promise<NotionClient | null> {
    const creds = await this.getCredentialsForUser(userId);
    if (!creds) return null;
    return new NotionClient({ apiKey: creds.apiKey, databaseId: creds.databaseId });
  }

  async getCredentials(userId: string): Promise<{ apiKey: string; databaseId: string } | null> {
    return this.getCredentialsForUser(userId);
  }

  private async getCredentialsForUser(userId: string): Promise<{ apiKey: string; databaseId: string } | null> {
    const admin = supabaseService.getAdminClient();
    if (!admin) return this.getGlobalCredentials();

    const { data } = await admin
      .from('user_integrations')
      .select('encrypted_credentials')
      .eq('user_id', userId)
      .eq('provider', 'notion')
      .eq('status', 'active')
      .single();

    if (data?.encrypted_credentials?.data) {
      const credentials = decryptCredentials(data.encrypted_credentials.data);
      return { apiKey: credentials.api_key, databaseId: credentials.database_id };
    }

    return this.getGlobalCredentials();
  }

  private getGlobalCredentials(): { apiKey: string; databaseId: string } | null {
    const apiKey = process.env.NOTION_API_KEY;
    const databaseId = process.env.NOTION_DATABASE_ID;
    if (!apiKey || !databaseId) return null;
    return { apiKey, databaseId };
  }
}

export const userNotionService = new UserNotionService();
