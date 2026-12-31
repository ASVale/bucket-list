import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { noteOpened } from '@/ui/home/deskStore';
import { ScreenRoom } from '@/ui/shell/Bar';
import { ListStage } from '@/ui/shell/ListStage';
import { presentationOf, screenOptionsFor } from '@/ui/shell/screens';
import { SheetFrame } from '@/ui/shell/SheetFrame';

/** The sheets always rise over the list itself, even when opened by a link. */
export const unstable_settings = { anchor: 'index' };

/**
 * One list: the form (index), the sheets that rise over it, and its other views
 * (map, timeline, stats, settings, together), which take the whole screen.
 * On a wide window `ListStage` puts the rail of lists beside the form.
 */
export default function ListLayout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  useEffect(() => {
    if (id) noteOpened(id);
  }, [id]);
  return (
    <Stack
      screenOptions={({ route }) => ({
        headerShown: false,
        ...(presentationOf(route.name) === 'sheet' && { contentStyle: { backgroundColor: 'transparent' } }),
        ...screenOptionsFor(route.name, { os: Platform.OS }),
      })}
      screenLayout={({ route, navigation, children }) => (
        <ScreenRoom name={`list/[id]/${route.name}`}>
          {route.name === 'index' ? (
            <ListStage id={id}>
              {(route.params as { id?: string } | undefined)?.id ? (
                children
              ) : (
                <TellId id={id} tell={(params) => navigation.setParams(params)} />
              )}
            </ListStage>
          ) : presentationOf(route.name) === 'sheet' ? (
            <SheetFrame>{children}</SheetFrame>
          ) : (
            children
          )}
        </ScreenRoom>
      )}
    />
  );
}

/**
 * A list put in behind its own sheet as the anchor (see `openOnList`) arrives
 * without its address. Give it that before it is drawn.
 */
function TellId({ id, tell }: { id: string; tell: (params: { id: string }) => void }) {
  useEffect(() => tell({ id }));
  return null;
}
