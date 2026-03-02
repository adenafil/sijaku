#!/usr/bin/env bun
/**
 * Create Admin User via Better Auth API
 * Run this after database seeding
 * 
 * Usage: bun scripts/create-admin.ts
 */

const API_BASE = 'http://localhost:3000';
const ADMIN_EMAIL = 'admin@uisi.ac.id';
const ADMIN_PASSWORD = 'admin123';
const ADMIN_NAME = 'Administrator UISI';

async function createAdminUser() {
  console.log('👤 Creating admin user via Better Auth API...\n');
  
  try {
    // First check if user already exists by trying to sign in
    const signInRes = await fetch(`${API_BASE}/api/auth/sign-in/email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Origin': API_BASE,
      },
      body: JSON.stringify({
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
      }),
    });

    if (signInRes.ok) {
      console.log('✅ Admin user already exists and password is correct!');
      const data = await signInRes.json();
      console.log(`   Email: ${data.user.email}`);
      console.log(`   Name: ${data.user.name}`);
      return;
    }

    // If sign in fails, try to sign up
    console.log('   Admin user not found or password invalid. Creating new user...');
    
    const signUpRes = await fetch(`${API_BASE}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Origin': API_BASE,
      },
      body: JSON.stringify({
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
        name: ADMIN_NAME,
      }),
    });

    const data = await signUpRes.json();
    
    if (!signUpRes.ok) {
      console.error('❌ Failed to create admin user:', data.message || 'Unknown error');
      console.error('   Response:', JSON.stringify(data, null, 2));
      process.exit(1);
    }

    console.log('✅ Admin user created successfully!');
    console.log(`   Email: ${data.user.email}`);
    console.log(`   Name: ${data.user.name}`);
    console.log(`   ID: ${data.user.id}`);
    
  } catch (error) {
    console.error('❌ Error:', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

// Wait a moment for API to be ready
console.log('⏳ Waiting for API server...');
setTimeout(() => {
  createAdminUser();
}, 2000);
