import { RoomType } from '@sijaku/database';

import { processRoomImport } from './room-import.processor';

function createPrismaMock() {
  return {
    room: {
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(({ data }) => Promise.resolve({ id: 'room-1', ...data })),
      update: jest.fn(({ data }) => Promise.resolve({ id: 'room-1', ...data })),
    },
  };
}

describe('room import processor', () => {
  it('creates rooms', async () => {
    const prisma = createPrismaMock();

    const result = await processRoomImport(
      [{ code: 'R101', name: 'Room 101', location: 'B', type: 'theory', capacity: 40 }],
      false,
      prisma as any,
    );

    expect(result.imported).toBe(1);
    expect(prisma.room.create).toHaveBeenCalledWith({
      data: {
        code: 'R101',
        name: 'Room 101',
        location: 'B',
        type: RoomType.THEORY,
        capacity: 40,
      },
    });
  });

  it('skips existing rooms when overwrite is false', async () => {
    const prisma = createPrismaMock();
    prisma.room.findMany.mockResolvedValue([{ id: 'room-1', code: 'R101' }]);

    const result = await processRoomImport(
      [{ code: 'R101', name: 'Room 101', location: 'B' }],
      false,
      prisma as any,
    );

    expect(result.skipped).toBe(1);
    expect(prisma.room.create).not.toHaveBeenCalled();
    expect(prisma.room.update).not.toHaveBeenCalled();
  });

  it('updates existing rooms when overwrite is true', async () => {
    const prisma = createPrismaMock();
    prisma.room.findMany.mockResolvedValue([{ id: 'room-1', code: 'R101' }]);

    const result = await processRoomImport(
      [{ code: 'R101', name: 'Updated Room', location: 'A', type: 'lab_multimedia' }],
      true,
      prisma as any,
    );

    expect(result.updated).toBe(1);
    expect(prisma.room.update).toHaveBeenCalledWith({
      where: { id: 'room-1' },
      data: {
        name: 'Updated Room',
        location: 'A',
        type: RoomType.LAB_MULTIMEDIA,
        capacity: 30,
      },
    });
  });
});
