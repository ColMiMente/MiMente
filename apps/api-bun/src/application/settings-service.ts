import { supabaseService } from '../infrastructure/supabase-client';

export interface SystemSetting {
  key: string;
  value: any;
  description?: string;
  category?: string;
  updated_at?: string;
}

export interface SettingWithOverride extends SystemSetting {
  isOverridden: boolean;
  userValue?: any;
}

export class SettingsService {
  private systemCache: Map<string, any> = new Map();
  private systemLastFetch = 0;
  private userCache: Map<string, Map<string, any>> = new Map();
  private userLastFetch: Map<string, number> = new Map();
  private readonly CACHE_TTL = 30000;

  private getAdmin() {
    return supabaseService.getAdminClient();
  }

  private isSystemCacheValid(): boolean {
    return this.systemCache.size > 0 && Date.now() - this.systemLastFetch < this.CACHE_TTL;
  }

  private isUserCacheValid(userId: string): boolean {
    const last = this.userLastFetch.get(userId);
    return !!last && Date.now() - last < this.CACHE_TTL && this.userCache.has(userId);
  }

  async getSystemSetting<T>(key: string, defaultValue?: T): Promise<T> {
    if (!this.isSystemCacheValid()) {
      await this.refreshSystemCache();
    }
    return this.systemCache.has(key) ? this.systemCache.get(key) as T : defaultValue as T;
  }

  async getEffectiveSetting<T>(userId: string, key: string, defaultValue?: T): Promise<T> {
    const admin = this.getAdmin();
    if (!admin) return (await this.getSystemSetting(key, defaultValue))!;

    const { data } = await admin.rpc('get_effective_setting', { p_user_id: userId, p_key: key });

    if (data !== null && data !== undefined) return data as T;
    return defaultValue as T;
  }

  async getUserSettings(userId: string): Promise<Record<string, any>> {
    if (this.isUserCacheValid(userId)) {
      return Object.fromEntries(this.userCache.get(userId)!);
    }

    const admin = this.getAdmin();
    if (!admin) return {};

    const { data, error } = await admin
      .from('user_settings')
      .select('key, value')
      .eq('user_id', userId);

    if (error) {
      console.error('❌ Error fetching user settings:', error);
      return {};
    }

    const map = new Map<string, any>();
    for (const row of data || []) {
      map.set(row.key, row.value);
    }
    this.userCache.set(userId, map);
    this.userLastFetch.set(userId, Date.now());

    return Object.fromEntries(map);
  }

  async setUserSetting(userId: string, key: string, value: any): Promise<boolean> {
    const admin = this.getAdmin();
    if (!admin) return false;

    const { error } = await admin
      .from('user_settings')
      .upsert({ user_id: userId, key, value, updated_at: new Date().toISOString() }, { onConflict: 'user_id,key' });

    if (error) {
      console.error(`❌ Error upserting user setting ${key}:`, error);
      return false;
    }

    const userMap = this.userCache.get(userId) || new Map();
    userMap.set(key, value);
    this.userCache.set(userId, userMap);
    this.userLastFetch.set(userId, Date.now());
    return true;
  }

  async deleteUserSetting(userId: string, key: string): Promise<boolean> {
    const admin = this.getAdmin();
    if (!admin) return false;

    const { error } = await admin
      .from('user_settings')
      .delete()
      .eq('user_id', userId)
      .eq('key', key);

    if (error) {
      console.error(`❌ Error deleting user setting ${key}:`, error);
      return false;
    }

    this.userCache.get(userId)?.delete(key);
    return true;
  }

  async getSettingsList(userId?: string): Promise<SettingWithOverride[]> {
    const admin = this.getAdmin();
    if (!admin) return [];

    const { data: systemData, error } = await admin
      .from('system_settings')
      .select('*')
      .order('category', { ascending: true })
      .order('key', { ascending: true });

    if (error || !systemData) return [];

    const userOverrides = userId ? await this.getUserSettings(userId) : {};

    return systemData.map((row: any) => ({
      key: row.key,
      value: row.key in userOverrides ? userOverrides[row.key] : row.value,
      description: row.description,
      category: row.category,
      updated_at: row.updated_at,
      isOverridden: row.key in userOverrides,
      userValue: userOverrides[row.key],
    }));
  }

  async get<T>(key: string, defaultValue?: T): Promise<T> {
    return this.getSystemSetting(key, defaultValue);
  }

  private async refreshSystemCache(): Promise<void> {
    const admin = this.getAdmin();
    if (!admin) return;

    const { data, error } = await admin
      .from('system_settings')
      .select('*');

    if (error) {
      console.error('❌ Error fetching system settings:', error);
      return;
    }

    this.systemCache.clear();
    for (const item of data || []) {
      this.systemCache.set(item.key, item.value);
    }
    this.systemLastFetch = Date.now();
  }
}

export const settingsService = new SettingsService();
