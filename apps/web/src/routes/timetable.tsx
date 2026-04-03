import { createFileRoute } from '@tanstack/react-router'
import Timetable from '@/components/timetable'

export const Route = createFileRoute('/timetable')({
  component: TimetableRoute,
})

function TimetableRoute() {
  return (
    <>
      <Timetable />
    </>
  );
}
