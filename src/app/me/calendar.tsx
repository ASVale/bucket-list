import { lazy, Suspense } from 'react';

import { BucketScreen } from '@/ui/brand/BucketLoad';

// Asked for when it is opened: nothing of it is in what the app starts with.
const Calendar = lazy(() => import('@/ui/calendar/Calendar').then((page) => ({ default: page.Calendar })));

export default function CalendarRoute() {
  return <Suspense fallback={<BucketScreen label="Opening your calendar" quiet dark backdrop="#2E4C42" />}><Calendar /></Suspense>;
}
