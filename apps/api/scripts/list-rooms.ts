#!/usr/bin/env bun
import { fetchAllRooms } from './utils/api-client.js';

async function listRooms() {
  const rooms = await fetchAllRooms();

  console.log('All available rooms:\n');
  rooms.forEach((r: any, i: number) => {
    console.log(`${i + 1}. ${r.code} - ${r.name} (${r.type}, capacity: ${r.capacity})`);
  });
}

listRooms().catch(console.error);
