#!/usr/bin/env bun
import { fetchScheduleById, fetchAllRooms } from './utils/api-client.js';

async function debug() {
  const entryId = process.argv[2] || 'cmn3f7dpv054fyj9doiu3yev0';

  console.log('Debugging constraint check for:', entryId, '\n');

  const [scheduleEntry, rooms] = await Promise.all([
    fetchScheduleById(entryId),
    fetchAllRooms(),
  ]);

  console.log('Schedule Entry Room:', scheduleEntry.room);
  console.log('Room code from entry:', scheduleEntry.room?.code);

  console.log('\nTotal rooms:', rooms.length);

  console.log('\nAll Rooms (first 10):');
  rooms.slice(0, 10).forEach((r: any) => {
    console.log(`  - ${r.code} (capacity: ${r.capacity})`);
  });

  console.log('\nLooking for room with code:', scheduleEntry.room?.code);
  const found = rooms.find((r: any) => r.code === scheduleEntry.room?.code);
  console.log('Found:', found ? 'YES' : 'NO');
  if (found) {
    console.log('Room details:', found);
  }
}

debug().catch(console.error);
