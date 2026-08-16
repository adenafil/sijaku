#!/usr/bin/env bun
/**
 * Login script to get auth token/cookie for API testing
 *
 * Usage:
 *   bun run scripts/login.ts --email=admin@example.edu --password='your-password'
 *
 * This script saves the cookie to ../../cookies.txt for use by other scripts
 */

import { parseArgs } from 'util';
import { writeFileSync } from 'fs';
import { resolve } from 'path';

const API_BASE_URL = process.env.API_URL || 'http://localhost:3000';

const { values } = parseArgs({
  args: Bun.argv,
  options: {
    email: { type: 'string' },
    password: { type: 'string' },
  },
  strict: true,
  allowPositionals: true,
});

async function login() {
  if (!values.email || !values.password) {
    throw new Error('Provide both --email and --password.');
  }
  console.log('🔐 Logging in...');
  console.log(`   Email: ${values.email}`);

  try {
    // Try better-auth endpoint
    const response = await fetch(`${API_BASE_URL}/api/auth/sign-in/email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: values.email,
        password: values.password,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Login failed: ${response.status} ${error}`);
    }

    const data = await response.json();
    const cookies = response.headers.get('set-cookie');

    console.log('✅ Login successful!');
    console.log('👤 User:', data.user?.name || data.user?.email);

    // Save cookies directly (simple format like test-api.ts)
    if (cookies) {
      const cookiePath = resolve(process.cwd(), '../../cookies.txt');
      writeFileSync(cookiePath, cookies);
      console.log('💾 Cookie saved to:', cookiePath);
      console.log('\n💡 You can now run other scripts without logging in again.');
    }

    return data;
  } catch (error: any) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

login();
