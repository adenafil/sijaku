#!/usr/bin/env bun
import { fetchSchedules, fetchAllRooms } from './utils/api-client.js';

async function findValidSchedule() {
  console.log('Finding schedule with valid room...\n');

  const [schedules, rooms] = await Promise.all([
    fetchSchedules(),
    fetchAllRooms(),
  ]);
  const validRoomCodes = new Set(rooms.map((r: any) => r.code));

  console.log('Total schedules:', schedules.length);
  console.log('Total rooms:', rooms.length);

  // Find schedules with valid rooms
  const validSchedules = schedules.filter((s: any) => validRoomCodes.has(s.room?.code));
  const invalidSchedules = schedules.filter((s: any) => !validRoomCodes.has(s.room?.code));

  console.log('\nSchedules with VALID rooms:', validSchedules.length);
  console.log('Schedules with INVALID rooms:', invalidSchedules.length);

  if (validSchedules.length > 0) {
    console.log('\nFirst valid schedule:');
    const s = validSchedules[0];
    console.log(`  ID: ${s.id}`);
    console.log(`  Course: ${s.course?.name}`);
    console.log(`  Room: ${s.room?.code} (${s.room?.name})`);
    console.log(`  Day: ${s.timeSlot?.day}`);
    console.log(`  Time: ${s.timeSlot?.startTime} - ${s.timeSlot?.endTime}`);
  }

  if (invalidSchedules.length > 0) {
    console.log('\nSample invalid schedules (room not found):');
    invalidSchedules.slice(0, 3).forEach((s: any) => {
      console.log(`  - ${s.id}: room=${s.room?.code}, course=${s.course?.name}`);
    });
  }
}

findValidSchedule().catch(console.error);
