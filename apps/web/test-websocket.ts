#!/usr/bin/env bun
/**
 * WebSocket Diagnostic Script
 * Test WebSocket connection, subscription, and real-time updates
 * 
 * Usage: bun test-websocket.ts <optimization-id>
 * Example: bun test-websocket.ts cmmjl7nz40001hj9dslfncjf4
 */

import { io, Socket } from 'socket.io-client';
import { existsSync, readFileSync } from 'fs';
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
  const colors = { success: c.green, error: c.red, warning: c.yellow, info: c.blue };
  const prefix = type === 'success' ? '✅' : type === 'error' ? '❌' : type === 'warning' ? '⚠️' : 'ℹ️';
  console.log(`${colors[type]}${prefix}${c.reset} ${message}`);
}

function section(title: string) {
  console.log(`\n${c.magenta}${'='.repeat(60)}${c.reset}`);
  console.log(`${c.magenta}  ${title}${c.reset}`);
  console.log(`${c.magenta}${'='.repeat(60)}${c.reset}\n`);
}

async function testWebSocketConnection(optimizationId: string) {
  log('info', `Connecting to WebSocket for optimization: ${optimizationId}`);
  
  return new Promise<void>((resolve, reject) => {
    let eventCount = 0;
    let lastProgress: any = null;
    let startTime = Date.now();
    
    const socket = io(`${API_BASE}/optimization`, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    // Timeout after 30 seconds
    const timeout = setTimeout(() => {
      socket.disconnect();
      if (eventCount === 0) {
        reject(new Error('No events received in 30 seconds'));
      } else {
        const duration = (Date.now() - startTime) / 1000;
        log('success', `Test completed! Received ${eventCount} events in ${duration.toFixed(1)}s`);
        resolve();
      }
    }, 30000);

    socket.on('connect', () => {
      log('success', `WebSocket connected: ${socket.id}`);
      log('info', 'Subscribing to optimization...');
      socket.emit('subscribe-optimization', { optimizationId });
    });

    socket.on('subscribed', (data) => {
      log('success', `Subscribed: ${data.message}`);
      log('info', 'Waiting for progress events...');
    });

    socket.on('optimization-progress', (data) => {
      eventCount++;
      lastProgress = data;
      const progress = data.progress?.toFixed(1) || 'N/A';
      log('info', 
        `[Event ${eventCount}] Iteration: ${c.cyan}${data.iteration}${c.reset} | ` +
        `Progress: ${c.green}${progress}%${c.reset} | ` +
        `Cost: ${data.currentCost?.toFixed(2) || 'N/A'} | ` +
        `Temp: ${Math.round(data.temperature || 0)}`
      );
    });

    socket.on('optimization-completed', (data) => {
      log('success', '✨ Optimization completed!');
      clearTimeout(timeout);
      socket.disconnect();
      resolve();
    });

    socket.on('optimization-error', (data) => {
      log('error', `Optimization error: ${data.error}`);
      clearTimeout(timeout);
      socket.disconnect();
      reject(new Error(data.error));
    });

    socket.on('connect_error', (error) => {
      log('error', `Connection error: ${error.message}`);
      clearTimeout(timeout);
      socket.disconnect();
      reject(error);
    });

    socket.on('disconnect', (reason) => {
      log('warning', `Disconnected: ${reason}`);
    });

    // Handle unexpected errors
    socket.on('error', (error) => {
      log('error', `Socket error: ${error}`);
    });
  });
}

// Main test flow
async function main() {
  const optimizationId = process.argv[2];
  
  if (!optimizationId) {
    console.log(`\n${c.red}Usage: bun test-websocket.ts <optimization-id>${c.reset}`);
    console.log(`${c.yellow}Example: bun test-websocket.ts cmmjl7nz40001hj9dslfncjf4${c.reset}\n`);
    process.exit(1);
  }

  console.log(`\n${c.magenta}${'█'.repeat(60)}${c.reset}`);
  console.log(`${c.magenta}█${' '.repeat(58)}█${c.reset}`);
  console.log(`${c.magenta}█${' '.repeat(10)}WEBSOCKET DIAGNOSTIC TEST${' '.repeat(23)}█${c.reset}`);
  console.log(`${c.magenta}█${' '.repeat(58)}█${c.reset}`);
  console.log(`${c.magenta}${'█'.repeat(60)}${c.reset}\n`);

  try {
    await testWebSocketConnection(optimizationId);
    console.log(`\n${c.green}✅ WebSocket test PASSED${c.reset}\n`);
  } catch (error: any) {
    console.log(`\n${c.red}❌ WebSocket test FAILED: ${error.message}${c.reset}\n`);
    process.exit(1);
  }
}

main();
