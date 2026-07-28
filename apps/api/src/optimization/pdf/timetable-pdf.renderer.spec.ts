import { renderTimetablePdfHtml } from './timetable-pdf.renderer';

const input = {
  optimizationId: 'secret-optimization-id',
  optimizationName: 'Internal optimization name',
  generatedAt: new Date('2026-07-25T00:00:00Z'),
  classes: [
    {
      className: 'Teacher Siti Aminah',
      entries: [
        {
          className: 'Teacher Siti Aminah',
          classCodes: ['IF-1A'],
          courseCode: 'IF101',
          courseName: 'Algoritma',
          roomCode: 'R1',
          lecturerCodes: ['RNU', 'DAP'],
          day: 'Monday',
          startTime: '07:30',
          endTime: '09:10',
        },
      ],
    },
  ],
};

describe('timetable PDF renderer public mode', () => {
  it('shows lecturer codes for public class pages without exposing optimization metadata', () => {
    const html = renderTimetablePdfHtml({
      ...input,
      publicMode: true,
      showLecturerCodes: true,
    });

    expect(html).toContain('RNU / DAP');
    expect(html).not.toContain('secret-optimization-id');
    expect(html).not.toContain('Internal optimization name');
  });

  it('keeps lecturer page names while hiding lecturer codes and optimization metadata', () => {
    const html = renderTimetablePdfHtml({ ...input, publicMode: true });

    expect(html).toContain('Teacher Siti Aminah');
    expect(html).not.toContain('RNU / DAP');
    expect(html).not.toContain('secret-optimization-id');
    expect(html).not.toContain('Internal optimization name');
  });

  it('preserves lecturer codes for private downloads', () => {
    const html = renderTimetablePdfHtml(input);
    expect(html).toContain('RNU / DAP');
  });
});
