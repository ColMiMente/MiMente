import { test, expect } from '@playwright/test';
import { clearSession, login, register, USER1 } from '../../support/auth';

/**
 * SEC-001: Supabase Auth Flow
 * Complete sign-in/sign-up/sign-out flow
 */
test.describe('SEC-001: Supabase Auth Flow', () => {
  
  test('should show login page with email and password fields', async ({ page }) => {
    await page.goto('/login');
    
    // Check page loads
    await expect(page).toHaveTitle(/Iniciar Sesión/);
    
    // Check form elements exist
    await expect(page.locator('#email')).toBeVisible();
    await expect(page.locator('#password')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
    await expect(page.locator('#guest-mode-button')).toBeVisible();
    await expect(page.getByRole('link', { name: /Reg.strate/i })).toBeVisible();
  });

  test('should login with guest mode button', async ({ page }) => {
    await clearSession(page);
    await page.goto('/login');

    await page.waitForFunction(() => {
      const authState = (window as Window & { __AUTH_STATE__?: unknown }).__AUTH_STATE__;
      return Boolean(authState);
    }, undefined, { timeout: 15000 });

    await page.locator('#guest-mode-button').click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20000 });
  });

  test('should navigate to register page from login', async ({ page }) => {
    await page.goto('/login');

    await page.getByRole('link', { name: /Reg.strate/i }).click();

    await expect(page).toHaveURL(/\/register/, { timeout: 10000 });
    await expect(page.locator('#fullName')).toBeVisible();
    await expect(page.locator('#email')).toBeVisible();
    await expect(page.locator('#password')).toBeVisible();
    await expect(page.getByRole('button', { name: /Crear Cuenta/i })).toBeVisible();
  });

  test('should register and redirect to dashboard', async ({ page }) => {
    const uniqueEmail = `dev.signup.${Date.now()}.${Math.floor(Math.random() * 100000)}@example.com`;

    await register(page, uniqueEmail, 'DevSignup123!', 'Dev Signup User');

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20000 });
  });

  test('should show error for invalid credentials', async ({ page }) => {
    await page.goto('/login');
    
    // Fill invalid credentials
    await page.locator('#email').fill('invalid@test.com');
    await page.locator('#password').fill('wrongpassword');
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/\/login/, { timeout: 10000 });

    await expect(page).not.toHaveURL(/\/dashboard/, { timeout: 10000 });
  });

  test('should redirect to dashboard on successful login', async ({ page }) => {
    await login(page, USER1.email, USER1.password);
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15000 });
  });

  test('should successfully logout', async ({ page }) => {
    await login(page, USER1.email, USER1.password);

    await clearSession(page);
    await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
  });
});

/**
 * SEC-002: Session Persistence
 * Session persists across page reloads
 */
test.describe('SEC-002: Session Persistence', () => {
  
  test('should persist session across page reloads', async ({ page }) => {
    await login(page, USER1.email, USER1.password);
    
    // Verify session exists in localStorage
    const localStorageKeys = await page.evaluate(() => Object.keys(localStorage));
    const hasSupabaseSession = localStorageKeys.some(key => 
      key.includes('supabase') || key.includes('sb-')
    );
    expect(hasSupabaseSession).toBeTruthy();
    
    // Reload the page
    await page.reload();
    
    // Should still be logged in (redirected to dashboard or stay on dashboard)
    await expect(page).toHaveURL(/\/(dashboard|login)/, { timeout: 10000 });
    
    // If redirected to login, session was not persisted
    // If on dashboard, session was persisted
    const isOnDashboard = page.url().includes('dashboard');
    expect(isOnDashboard).toBeTruthy();
  });

  test('should maintain auth state in nanostores after navigation', async ({ page }) => {
    await login(page, USER1.email, USER1.password);
    
    // Navigate to another page
    await page.goto('/chat');
    
    // Should still be authenticated (not redirected to login)
    await expect(page).not.toHaveURL(/\/login/, { timeout: 5000 });
    
    // Navigate back to dashboard
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 5000 });
  });
});

/**
 * SEC-003: Auth State Guards
 * Protected routes redirect unauthenticated users
 */
test.describe('SEC-003: Auth State Guards', () => {
  
  test('should redirect unauthenticated user from dashboard to login', async ({ page }) => {
    await clearSession(page);
    
    // Try to access protected dashboard page
    await page.goto('/dashboard');
    
    // Should be redirected to login
    await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
  });

  test('should redirect unauthenticated user from jobs page to login', async ({ page }) => {
    await clearSession(page);
    
    await page.goto('/jobs');
    
    // Should be redirected to login
    await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
  });

  test('should allow authenticated user to access protected routes', async ({ page }) => {
    await login(page, USER1.email, USER1.password);
    
    // Should be able to access protected routes
    const protectedRoutes = ['/dashboard', '/jobs', '/chat', '/settings', '/indexing'];
    
    for (const route of protectedRoutes) {
      await page.goto(route);
      await expect(page).toHaveURL(new RegExp(route), { timeout: 10000 });
    }
  });

  test('should allow access to public routes without authentication', async ({ page }) => {
    // Public routes should be accessible
    await page.goto('/');
    await expect(page).toHaveTitle(/Mi Mente Online/);
    
    await page.goto('/login');
    await expect(page.locator('#email')).toBeVisible();
    
    await page.goto('/register');
    await expect(page.locator('#fullName')).toBeVisible();
    await expect(page.getByRole('button', { name: /Crear Cuenta/i })).toBeVisible();
  });
});
