#!/usr/bin/env bun
/**
 * SIJAKU API Test Script
 * Automated: Login → Run Optimization → Poll Progress → Results
 *
 * Usage: bun test-api.ts
 * Note: Make sure API (port 3000) and Worker are running!
 */

import { writeFileSync, existsSync, readFileSync, unlinkSync } from 'fs';
import { join } from 'path';

const API_BASE = 'http://localhost:3000';
const COOKIE_FILE = join(process.cwd(), '.test-cookies.txt');

// Colors
const c = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
};

function log(type: 'success' | 'error' | 'warning' | 'info', message: string) {
  const colors = {
    success: c.green,
    error: c.red,
    warning: c.yellow,
    info: c.blue,
  };
  const prefix =
    type === 'success'
      ? '✅'
      : type === 'error'
        ? '❌'
        : type === 'warning'
          ? '⚠️'
          : 'ℹ️';
  console.log(`${colors[type]}${prefix}${c.reset} ${message}`);
}

function section(title: string) {
  console.log(`\n${c.magenta}${'='.repeat(60)}${c.reset}`);
  console.log(`${c.magenta}  ${title}${c.reset}`);
  console.log(`${c.magenta}${'='.repeat(60)}${c.reset}\n`);
}

async function checkServer(): Promise<boolean> {
  log('info', 'Checking API server (localhost:3000)...');
  try {
    const res = await fetch(`${API_BASE}/`);
    if (res.status === 401) {
      log('success', 'API server is running!');
      return true;
    }
  } catch {
    log('error', 'API server NOT running!');
    log('warning', 'Run: turbo run dev');
  }
  return false;
}

async function login(): Promise<boolean> {
  section('STEP 1: LOGIN');

  const email = process.env.SIJAKU_TEST_EMAIL;
  const password = process.env.SIJAKU_TEST_PASSWORD;
  if (!email || !password) {
    log(
      'error',
      'Set SIJAKU_TEST_EMAIL and SIJAKU_TEST_PASSWORD before running this test.',
    );
    return false;
  }

  log('info', `Signing in as ${email}...`);

  const res = await fetch(`${API_BASE}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:3000',
    },
    body: JSON.stringify({
      email,
      password,
    }),
  });

  let data;
  try {
    data = await res.json();
  } catch (e) {
    data = null;
  }

  if (!res.ok) {
    log(
      'error',
      `Login failed: ${data?.message || `HTTP ${res.status} ${res.statusText}`}`,
    );
    return false;
  }

  // Save cookies
  const cookies = res.headers.get('set-cookie');
  if (cookies) {
    writeFileSync(COOKIE_FILE, cookies);
    log('success', `Login successful! Welcome, ${data.user.name}`);
    log('info', `User ID: ${data.user.id}`);
    return true;
  }

  log('warning', 'Login ok but no cookies');
  return false;
}

async function runOptimization(): Promise<string | null> {
  section('STEP 2: RUN OPTIMIZATION');

  if (!existsSync(COOKIE_FILE)) {
    log('error', 'No cookies found. Please login first.');
    return null;
  }

  const cookies = readFileSync(COOKIE_FILE, 'utf-8');

  log('info', 'Submitting optimization job...');

  const res = await fetch(`${API_BASE}/optimization/run`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookies,
    },
    body: JSON.stringify({
      name: `Test Run ${new Date().toISOString()}`,
      algorithmType: 'HYBRID',
      clearExisting: true,
    }),
  });

  let data;
  try {
    data = await res.json();
  } catch (e) {
    data = null;
  }

  if (!res.ok) {
    log(
      'error',
      `Failed: ${data?.message || `HTTP ${res.status} ${res.statusText}`}`,
    );
    return null;
  }

  if (!data?.optimization?.id) {
    log('error', 'Invalid response: optimization data missing');
    console.log('Response:', JSON.stringify(data, null, 2));
    return null;
  }

  log('success', 'Optimization job created!');
  log('info', `Job ID: ${c.cyan}${data.optimization.id}${c.reset}`);
  log('info', `Status: ${data.job?.state || 'unknown'}`);

  return data.optimization.id;
}

async function waitForCompletion(jobId: string): Promise<any> {
  section('STEP 3: WAITING FOR COMPLETION');

  const cookies = existsSync(COOKIE_FILE)
    ? readFileSync(COOKIE_FILE, 'utf-8')
    : '';
  const maxAttempts = 60; // 5 minutes

  log('info', 'Polling progress every 5 seconds...\n');

  for (let i = 1; i <= maxAttempts; i++) {
    const res = await fetch(`${API_BASE}/optimization/${jobId}/progress`, {
      headers: { Cookie: cookies },
    });

    if (!res.ok) {
      log('error', 'Failed to get progress');
      return null;
    }

    const progress = await res.json();
    const percent = Math.round(progress.progress || 0);
    const status = progress.status;
    const iter = progress.iteration || 0;
    const total = progress.totalIterations || 20000;
    const temp = progress.temperature ? Math.round(progress.temperature) : 0;
    const hardVio = progress.hardViolations ?? 0;
    const softVio = progress.softViolations ?? 0;
    const cost = progress.cost ? Math.round(progress.cost) : 0;

    // Progress bar
    const barWidth = 30;
    const filled = Math.round((percent / 100) * barWidth);
    const bar = '█'.repeat(filled) + '░'.repeat(barWidth - filled);

    process.stdout.write(
      `\r${c.cyan}[${bar}]${c.reset} ${percent}% | ` +
        `${c.yellow}${status}${c.reset} | ` +
        `Iter: ${iter}/${total} | ` +
        `Temp: ${temp} | ` +
        `Cost: ${cost} | ` +
        `Hard: ${c.red}${hardVio}${c.reset} | ` +
        `Soft: ${c.yellow}${softVio}${c.reset}`,
    );

    if (status === 'COMPLETED') {
      console.log('\n');
      log('success', 'Optimization completed!');
      return progress;
    }

    if (status === 'FAILED') {
      console.log('\n');
      log('error', 'Optimization failed!');
      return progress;
    }

    await new Promise((r) => setTimeout(r, 5000));
  }

  console.log('\n');
  log('warning', 'Timeout! Check manually.');
  return null;
}

async function getFinalResult(jobId: string) {
  section('STEP 4: FINAL RESULTS');

  const cookies = existsSync(COOKIE_FILE)
    ? readFileSync(COOKIE_FILE, 'utf-8')
    : '';

  const res = await fetch(`${API_BASE}/optimization/${jobId}`, {
    headers: { Cookie: cookies },
  });

  if (!res.ok) {
    log('error', 'Failed to get final result');
    return;
  }

  const result = await res.json();

  // Data structure from getResultWithHistory endpoint
  const metrics = result.metrics || {};
  const totalIterations = metrics.totalIterations || result.iterations || 0;

  console.log(
    `${c.cyan}┌────────────────────────────────────────────┐${c.reset}`,
  );
  console.log(
    `${c.cyan}│${c.reset}  OPTIMIZATION SUMMARY                      ${c.cyan}│${c.reset}`,
  );
  console.log(
    `${c.cyan}├────────────────────────────────────────────┤${c.reset}`,
  );
  console.log(
    `${c.cyan}│${c.reset}  ID:          ${result.id}              ${c.cyan}│${c.reset}`,
  );
  console.log(
    `${c.cyan}│${c.reset}  Name:        ${result.name}              ${c.cyan}│${c.reset}`,
  );
  console.log(
    `${c.cyan}│${c.reset}  Status:      ${result.status}                    ${c.cyan}│${c.reset}`,
  );
  console.log(
    `${c.cyan}│${c.reset}  Algorithm:   ${result.algorithmType}                    ${c.cyan}│${c.reset}`,
  );
  console.log(
    `${c.cyan}├────────────────────────────────────────────┤${c.reset}`,
  );
  console.log(
    `${c.cyan}│${c.reset}  Final Cost:        ${metrics.finalCost ?? 'N/A'}        ${c.cyan}│${c.reset}`,
  );
  console.log(
    `${c.cyan}│${c.reset}  Hard Violations:   ${metrics.hardViolations ?? 'N/A'}                    ${c.cyan}│${c.reset}`,
  );
  console.log(
    `${c.cyan}│${c.reset}  Soft Violations:   ${metrics.softViolations ?? 'N/A'}                    ${c.cyan}│${c.reset}`,
  );
  console.log(
    `${c.cyan}│${c.reset}  Iterations:        ${totalIterations}                    ${c.cyan}│${c.reset}`,
  );
  console.log(
    `${c.cyan}│${c.reset}  Duration:          ${metrics.duration ?? 'N/A'}                    ${c.cyan}│${c.reset}`,
  );
  console.log(
    `${c.cyan}├────────────────────────────────────────────┤${c.reset}`,
  );
  console.log(
    `${c.cyan}│${c.reset}  Applied to Schedule: ${result.appliedToSchedule ? 'Yes ✓' : 'No ✗'}              ${c.cyan}│${c.reset}`,
  );
  console.log(
    `${c.cyan}└────────────────────────────────────────────┘${c.reset}`,
  );

  if (totalIterations === 0) {
    console.log(
      `\n${c.yellow}⚠️  NOTE: 0 iterations means worker might not be running!${c.reset}`,
    );
    console.log(
      `${c.yellow}   Make sure worker is running: bun run dev:worker${c.reset}`,
    );
  }

  // Show history summary if available
  if (result.history && result.history.length > 0) {
    console.log(
      `\n${c.blue}ℹ️  History data available: ${result.history.length} iterations${c.reset}`,
    );
    const first = result.history[0];
    const last = result.history[result.history.length - 1];
    console.log(
      `${c.blue}   Initial cost: ${first?.currentCost ?? 'N/A'} → Final cost: ${last?.currentCost ?? 'N/A'}${c.reset}`,
    );
  }
}

async function main() {
  console.log(`\n${c.magenta}${'█'.repeat(60)}${c.reset}`);
  console.log(`${c.magenta}█${' '.repeat(58)}█${c.reset}`);
  console.log(
    `${c.magenta}█${' '.repeat(15)}SIJAKU API TEST${' '.repeat(28)}█${c.reset}`,
  );
  console.log(`${c.magenta}█${' '.repeat(58)}█${c.reset}`);
  console.log(`${c.magenta}${'█'.repeat(60)}${c.reset}\n`);

  // Check server
  if (!(await checkServer())) {
    process.exit(1);
  }

  // Clean up old cookies
  if (existsSync(COOKIE_FILE)) {
    unlinkSync(COOKIE_FILE);
  }

  // Step 1: Login
  if (!(await login())) {
    process.exit(1);
  }

  // Step 2: Run optimization
  const jobId = await runOptimization();
  if (!jobId) {
    process.exit(1);
  }

  // Step 3: Wait for completion
  await waitForCompletion(jobId);

  // Step 4: Get final result
  await getFinalResult(jobId);

  // Cleanup
  section('TEST COMPLETE');
  log('success', 'All tests completed! 🎉');

  if (existsSync(COOKIE_FILE)) {
    log('info', `Cookies saved: ${COOKIE_FILE}`);
    log('info', 'You can use these cookies for manual testing:');
    console.log(
      `\n  ${c.cyan}curl http://localhost:3000/optimization -b ${COOKIE_FILE}${c.reset}\n`,
    );
  }
}

main().catch((error) => {
  log('error', `Unexpected error: ${error.message}`);
  process.exit(1);
});
