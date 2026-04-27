import { escapeHtml } from './timetable-html.helper';

describe('timetable html helper', () => {
  it('escapes HTML-sensitive characters', () => {
    expect(escapeHtml(`A&B <tag> "quote" 'single'`)).toBe(
      'A&amp;B &lt;tag&gt; &quot;quote&quot; &#39;single&#39;',
    );
  });
});
