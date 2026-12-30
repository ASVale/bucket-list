import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

const KEY = 'bucket-list/explained/';

/**
 * True the first time something is shown on this device, false ever after.
 * Starts false and turns true once storage has been read, so an explanation
 * never flashes up and disappears. Stays true until the caller unmounts.
 */
export function useFirstTime(name: string): boolean {
  const [first, setFirst] = useState(false);
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(KEY + name)
      .then((seen) => {
        if (!live || seen) return;
        setFirst(true);
        return AsyncStorage.setItem(KEY + name, '1');
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [name]);
  return first;
}
