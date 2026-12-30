import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';

const TAG = 'cooking';

/** Keep the screen lit while cooking: nobody wants to unlock it with floury hands. */
export function useAwake(): void {
  useEffect(() => {
    // Refused (a browser without it, a low battery) means the screen dims as usual.
    const lit = activateKeepAwakeAsync(TAG).then(() => true, () => false);
    return () => {
      void lit.then((was) => (was ? deactivateKeepAwake(TAG) : undefined)).catch(() => {});
    };
  }, []);
}
