import type { APIRequestContext, Browser, Page } from '@playwright/test';
import { createAuthenticatedSession, clearSession, getAuthState, login, USER1, USER2 } from './auth';
import { getJson, type AuthState } from './api';

const E2E_USERS = [USER1, USER2] as const;

type NotionIntegrationStatus = {
  connected?: boolean;
};

export async function resolveAuthWithNotion(request: APIRequestContext, browser: Browser): Promise<AuthState | null> {
  for (const user of E2E_USERS) {
    const auth = await createAuthenticatedSession(browser, user);
    const status = await getJson<NotionIntegrationStatus>(request, '/integrations/notion', auth);
    if (status.ok && Boolean(status.data?.connected)) {
      return auth;
    }
  }

  return null;
}

export async function loginWithNotionUser(page: Page, request: APIRequestContext): Promise<AuthState | null> {
  for (const user of E2E_USERS) {
    await login(page, user.email, user.password);
    const auth = await getAuthState(page);
    const status = await getJson<NotionIntegrationStatus>(request, '/integrations/notion', auth);
    if (status.ok && Boolean(status.data?.connected)) {
      return auth;
    }

    await clearSession(page);
  }

  return null;
}