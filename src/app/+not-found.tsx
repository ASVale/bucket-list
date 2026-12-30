import { useRouter } from 'expo-router';

import { DeskNotice } from '@/ui/shell/DeskNotice';

/** An address that leads nowhere: an old link, or one typed wrongly. */
export default function NotFound() {
  const router = useRouter();
  return (
    <DeskNotice
      mark="question"
      title="Nothing filed here"
      text="The page may have moved, or the link may have a slip of the pen in it. Your lists are where you left them."
      action="Back to my lists"
      onPress={() => router.replace('/')}
    />
  );
}
