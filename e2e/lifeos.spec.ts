import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const LIGHT_DIR = path.resolve(process.cwd(), 'docs/screenshots/light');
const DARK_DIR = path.resolve(process.cwd(), 'docs/screenshots/dark');

test.beforeAll(() => {
  fs.mkdirSync(LIGHT_DIR, { recursive: true });
  fs.mkdirSync(DARK_DIR, { recursive: true });
});

async function assertNoSeriousAxeViolations(
  page: import('@playwright/test').Page,
  label: string
) {
  await page.waitForTimeout(1000); // allow framer-motion stagger & 150ms theme transition to settle
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical'
  );
  expect(serious, `Axe violations on ${label}: ${JSON.stringify(serious)}`).toEqual([]);
}

test('full LifeOS E2E, theme persistence, dual-theme Axe contrast, and screenshots', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const uniqueEmail = `e2e_${Date.now()}@lifeos.dev`;

  // 1. Register a fresh user (starts in dark/system)
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/register');
  await page.fill('#register-name', 'E2E Tester');
  await page.fill('#register-email', uniqueEmail);
  await page.fill('#register-password', 'Password123!');
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL('/', { timeout: 10_000 });
  await expect(page.getByRole('heading', { name: /Hello,/i })).toBeVisible({
    timeout: 10_000,
  });

  // Switch explicitly to Dark theme & capture Dark screenshots + Axe
  await page.getByRole('radio', { name: 'Dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await assertNoSeriousAxeViolations(page, 'Dashboard (Dark)');
  await page.screenshot({ path: path.join(DARK_DIR, 'dashboard-desktop.png'), fullPage: true });

  // 2. Planner: create task and verify persistence after reload
  await page.goto('/planner');
  await expect(page.getByRole('heading', { name: 'Planner' })).toBeVisible();
  await page
    .getByPlaceholder('+ Quick add a task for today and press Enter...')
    .fill('E2E Persistent Task');
  await page.keyboard.press('Enter');
  await expect(page.getByText('E2E Persistent Task')).toBeVisible();
  await page.reload();
  await expect(page.getByText('E2E Persistent Task')).toBeVisible();
  await assertNoSeriousAxeViolations(page, 'Planner (Dark)');
  await page.screenshot({ path: path.join(DARK_DIR, 'planner-desktop.png'), fullPage: true });

  // 3. Goals: create goal with 1 milestone, toggle it, verify progress 0% -> 100%
  await page.goto('/goals');
  await expect(page.getByRole('heading', { name: 'Goal Tracker' })).toBeVisible();
  await page.getByRole('button', { name: /New Goal/i }).click();
  await page.fill('#goal-title', 'E2E Goal');
  await page.fill('#goal-milestone-input', 'First Milestone');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Create goal' }).click();
  await expect(page.getByText('E2E Goal')).toBeVisible();
  await page.getByRole('checkbox', { name: /Toggle milestone "First Milestone"/i }).click();
  await expect(page.getByText('100%').first()).toBeVisible();
  await assertNoSeriousAxeViolations(page, 'Goals (Dark)');
  await page.screenshot({ path: path.join(DARK_DIR, 'goals-desktop.png'), fullPage: true });

  // 4. Habits: create habit and mark done today
  await page.goto('/habits');
  await expect(page.getByRole('heading', { name: 'Habits', exact: true })).toBeVisible();
  await page.getByRole('button', { name: /New habit/i }).first().click();
  await page.fill('#habit-name', 'E2E Drink Water');
  await page.getByRole('button', { name: 'Create habit' }).click();
  await expect(page.getByText('E2E Drink Water')).toBeVisible();
  await page.getByRole('button', { name: /Mark "E2E Drink Water" as done today/i }).click();
  await expect(page.getByText('1/1 done today')).toBeVisible();
  await assertNoSeriousAxeViolations(page, 'Habits (Dark)');
  await page.screenshot({ path: path.join(DARK_DIR, 'habits-desktop.png'), fullPage: true });

  // 5. Second Brain: create note and search it
  await page.goto('/second-brain');
  await expect(page.getByRole('heading', { name: 'Second Brain' })).toBeVisible();
  await page.getByRole('button', { name: /New note/i }).click();
  await page.fill('#note-title', 'TCP Congestion Notes');
  await page.fill('#note-content', 'AIMD and BBR pacing algorithms');
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByText('TCP Congestion Notes')).toBeVisible();
  await page.getByLabel('Ask your second brain').fill('Congestion');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByText('TCP Congestion Notes')).toBeVisible();
  await assertNoSeriousAxeViolations(page, 'Second Brain (Dark)');
  await page.screenshot({ path: path.join(DARK_DIR, 'second-brain-desktop.png'), fullPage: true });

  // 6. AI Assistant (stubbed) -> propose -> confirm -> visible in Planner
  await page.route('**/api/agent/chat', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        reply: 'I scheduled Study CN for you. Please confirm below.',
        trace: [
          { node: 'Orchestrator', duration_ms: 45, status: 'ok' },
          { node: 'Planner Agent', duration_ms: 120, status: 'ok' },
        ],
        actions: [
          {
            id: '00000000-0000-4000-8000-000000000001',
            user_id: 'u',
            agent_name: 'planner',
            action_type: 'create_task',
            summary: 'Create task: Study CN (2 hours)',
            conversation_id: 'c1',
            payload: { title: 'Study CN (2 hours)', category: 'study', priority: 'high' },
            status: 'pending',
            created_at: new Date().toISOString(),
            resolved_at: null,
          },
        ],
        conversation_id: 'c1',
      }),
    });
  });

  await page.route('**/api/agent/actions/00000000-0000-4000-8000-000000000001/confirm', async (route) => {
    const token = await page.evaluate(() => localStorage.getItem('lifeos_token'));
    await page.request.post('/api/tasks', {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      data: { title: 'Study CN (2 hours)', category: 'study', priority: 'high' },
    });
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        action: { id: '00000000-0000-4000-8000-000000000001', status: 'applied' },
      }),
    });
  });

  await page.goto('/ai-assistant');
  await page.getByLabel('Message AI Assistant').fill('Plan my CN study session');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByText('Study CN (2 hours)')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByText('Applied', { exact: true })).toBeVisible();
  await assertNoSeriousAxeViolations(page, 'AI Assistant (Dark)');
  await page.screenshot({ path: path.join(DARK_DIR, 'assistant-desktop.png'), fullPage: true });

  await page.goto('/analytics');
  await expect(page.getByRole('heading', { name: 'Analytics' })).toBeVisible();
  await assertNoSeriousAxeViolations(page, 'Analytics (Dark)');
  await page.screenshot({ path: path.join(DARK_DIR, 'analytics-desktop.png'), fullPage: true });

  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await assertNoSeriousAxeViolations(page, 'Settings (Dark)');
  await page.screenshot({ path: path.join(DARK_DIR, 'settings-desktop.png'), fullPage: true });

  // 7. Switch to LIGHT mode, reload to confirm persistence & no dark bg
  await page.getByRole('radio', { name: 'Light theme' }).first().click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const htmlBg = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  expect(htmlBg).toBe('rgb(245, 247, 251)'); // #F5F7FB

  // Light mode Axe contrast checks + desktop screenshots across all pages
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Hello,/i })).toBeVisible();
  await assertNoSeriousAxeViolations(page, 'Dashboard (Light)');
  await page.screenshot({ path: path.join(LIGHT_DIR, 'dashboard-desktop.png'), fullPage: true });

  await page.goto('/planner');
  await assertNoSeriousAxeViolations(page, 'Planner (Light)');
  await page.screenshot({ path: path.join(LIGHT_DIR, 'planner-desktop.png'), fullPage: true });

  await page.goto('/goals');
  await assertNoSeriousAxeViolations(page, 'Goals (Light)');
  await page.screenshot({ path: path.join(LIGHT_DIR, 'goals-desktop.png'), fullPage: true });

  await page.goto('/habits');
  await assertNoSeriousAxeViolations(page, 'Habits (Light)');
  await page.screenshot({ path: path.join(LIGHT_DIR, 'habits-desktop.png'), fullPage: true });

  await page.goto('/second-brain');
  await assertNoSeriousAxeViolations(page, 'Second Brain (Light)');
  await page.screenshot({ path: path.join(LIGHT_DIR, 'second-brain-desktop.png'), fullPage: true });

  await page.goto('/ai-assistant');
  await assertNoSeriousAxeViolations(page, 'AI Assistant (Light)');
  await page.screenshot({ path: path.join(LIGHT_DIR, 'assistant-desktop.png'), fullPage: true });

  await page.goto('/analytics');
  await assertNoSeriousAxeViolations(page, 'Analytics (Light)');
  await page.screenshot({ path: path.join(LIGHT_DIR, 'analytics-desktop.png'), fullPage: true });

  await page.goto('/settings');
  await assertNoSeriousAxeViolations(page, 'Settings (Light)');
  await page.screenshot({ path: path.join(LIGHT_DIR, 'settings-desktop.png'), fullPage: true });

  // Mobile 390px screenshots in Light and Dark
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.screenshot({ path: path.join(LIGHT_DIR, 'dashboard-mobile.png'), fullPage: true });
  await page.goto('/planner');
  await page.screenshot({ path: path.join(LIGHT_DIR, 'planner-mobile.png'), fullPage: true });

  await page.evaluate(() => {
    localStorage.setItem('lifeos_theme', 'dark');
    document.documentElement.setAttribute('data-theme', 'dark');
    document.documentElement.classList.add('dark');
    document.documentElement.classList.remove('light');
  });
  await page.goto('/');
  await page.screenshot({ path: path.join(DARK_DIR, 'dashboard-mobile.png'), fullPage: true });
  await page.goto('/planner');
  await page.screenshot({ path: path.join(DARK_DIR, 'planner-mobile.png'), fullPage: true });
});
