import { expect, type Browser, type Page } from '@playwright/test';

export const USER1 = {
  email: process.env.DEV_E2E_USER_EMAIL ?? 'dev.e2e@MiMenteOnline.local',
  password: process.env.DEV_E2E_USER_PASSWORD ?? 'DevPlaywright123!',
};

export const USER2 = {
  email: process.env.DEV_E2E_USER2_EMAIL ?? 'dev.e2e.user2@MiMenteOnline.local',
  password: process.env.DEV_E2E_USER2_PASSWORD ?? 'DevPlaywright456!',
};

type AuthFormInput = {
  email: string;
  password: string;
  fullName?: string;
};

type BrowserWindowWithAuth = Window & {
  __AUTH_STATE__?: {
    session?: {
      access_token?: string;
      user?: { id?: string | null };
    } | null;
    user?: { id?: string | null } | null;
  };
};

export async function login(page: Page, email: string, password: string) {
  await page.goto('/login');

  await fillAuthForm(page, { email, password });

  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 30000 });
}

export async function register(page: Page, email: string, password: string, fullName: string) {
  await page.goto('/register');

  await fillAuthForm(page, { email, password, fullName });

  await page.click('button[type="submit"]');
}

async function fillAuthForm(page: Page, input: AuthFormInput) {
  if (input.fullName) {
    const fullNameInput = page.locator('#fullName');
    await fullNameInput.waitFor({ state: 'visible', timeout: 15000 });
    await fullNameInput.click({ clickCount: 3 });
    await fullNameInput.press('Backspace');
    await fullNameInput.type(input.fullName, { delay: 20 });
    await expect(fullNameInput).toHaveValue(input.fullName, { timeout: 5000 });
  }

  const emailInput = page.locator('#email');
  await emailInput.waitFor({ state: 'visible', timeout: 15000 });
  await emailInput.click({ clickCount: 3 });
  await emailInput.press('Backspace');
  await emailInput.type(input.email, { delay: 20 });

  const passwordInput = page.locator('#password');
  await passwordInput.click({ clickCount: 3 });
  await passwordInput.press('Backspace');
  await passwordInput.type(input.password, { delay: 20 });

  const confirmPasswordInput = page.locator('#confirmPassword');
  const confirmVisible = await confirmPasswordInput.isVisible().catch(() => false);
  if (confirmVisible) {
    await confirmPasswordInput.click({ clickCount: 3 });
    await confirmPasswordInput.press('Backspace');
    await confirmPasswordInput.type(input.password, { delay: 20 });
  }

  await expect(emailInput).toHaveValue(input.email, { timeout: 5000 });
  await expect(passwordInput).toHaveValue(input.password, { timeout: 5000 });
}

export async function clearSession(page: Page) {
  await page.context().clearCookies();
  await page.goto('/login');
  await page.evaluate(() => localStorage.clear());
}

export async function getAuthState(page: Page): Promise<{ accessToken: string; userId: string }> {
  await page.waitForFunction(() => {
    const win = window as BrowserWindowWithAuth;
    return Boolean(win.__AUTH_STATE__?.session?.access_token);
  }, undefined, { timeout: 15000 });

  const auth = await page.evaluate(() => {
    const win = window as BrowserWindowWithAuth;
    const accessToken = win.__AUTH_STATE__?.session?.access_token;
    const userId = win.__AUTH_STATE__?.user?.id ?? win.__AUTH_STATE__?.session?.user?.id;

    if (accessToken && userId) {
      return { accessToken, userId };
    }

    const localStorageKeys = Object.keys(localStorage);
    const authKey = localStorageKeys.find((key) => key === 'supabase.auth.token' || key.includes('auth-token'));
    if (!authKey) return null;

    const raw = localStorage.getItem(authKey);
    if (!raw) return null;

    try {
      const parsed = JSON.parse(raw);
      const session = parsed?.currentSession ?? parsed;
      const token = session?.access_token;
      const storedUserId = session?.user?.id;
      if (token && storedUserId) {
        return { accessToken: token, userId: storedUserId };
      }
    } catch {
      return null;
    }

    return null;
  });

  if (!auth?.accessToken || !auth.userId) {
    throw new Error('Authenticated session not found in browser state');
  }

  return auth;
}

export async function createAuthenticatedSession(browser: Browser, user = USER1) {
  const page = await browser.newPage();
  await login(page, user.email, user.password);
  const auth = await getAuthState(page);
  await page.close();
  return auth;
}
