#!/usr/bin/env bun
import { fetchSchedules, checkApiHealth } from './utils/api-client.js';

async function test() {
  console.log('Testing API client...\n');

  const healthy = await checkApiHealth();
  console.log('API Health:', healthy ? '✅ OK' : '❌ Failed');

  try {
    console.log('\nFetching schedules...');
    const schedules = await fetchSchedules();
    console.log('✅ Schedules count:', schedules.length);

    if (schedules.length > 0) {
      console.log('\nFirst 5 schedule IDs:');
      schedules.slice(0, 5).forEach((s, i) => {
        console.log(`  ${i + 1}. ${s.id} - ${s.course?.name || 'Unknown'} (${s.course?.kelas || 'No Class'})`);
      });
    } else {
      console.log('No schedules found');
    }
  } catch (e: any) {
    console.error('❌ Error:', e.message);
  }
}

test();
