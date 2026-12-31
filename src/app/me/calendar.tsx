import { lazy, Suspense } from 'react';
import { View } from 'react-native';

// Asked for when it is opened: nothing of it is in what the app starts with.
const Calendar = lazy(() => import('@/ui/calendar/Calendar').then((page) => ({ default: page.Calendar })));

export default function CalendarRoute() {
  return <Suspense fallback={<View style={{ flex: 1, backgroundColor: '#2E4C42' }} />}><Calendar /></Suspense>;
}
