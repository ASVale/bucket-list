import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import MapView, { Marker, type MapPressEvent, type Region } from 'react-native-maps';
import { SvgXml } from 'react-native-svg';

import { gather, inseparable, pileLevel } from '../cluster';
import { markOf, marksFor, type Mark } from '../cuisine';
import { fit } from '../geo';
import { pileSvg, pinLabel, pinSvg } from '../pinArt';
import type { MapPin, MapSurfaceProps } from '../provider/types';
import { cameraOf, regionAt, regionOf, zoomOf } from './region';

/**
 * Apple's map, through `react-native-maps` with no provider named: on an
 * iPhone or iPad that is MapKit, which needs no key. It has no search by name.
 * The pins are the same drawing as on our own map.
 *
 * What goes to Apple: the tiles for wherever is looked at, with what Apple's
 * Maps always sends (the time, the device and its language). Nothing about the
 * list. Built from the library's types and Expo's page for it; not seen
 * running, since the web preview cannot show it.
 *
 * On Android the same component would show Google's map and need a key in the
 * native build, so `decide` never chooses it there.
 */
export interface AppleMapProps extends MapSurfaceProps {
  /** The letters and rim of every cuisine on the list; worked out from the pins when left out. */
  marks?: ReadonlyMap<string, Mark>;
  /** The list's own words for its two states, for what a screen reader says of a pin. */
  words?: { done: string; todo: string };
}

/** Points across of one pin. */
const PIN = 52;
/** The closest a flight to one place goes when it is not told how close. */
const CLOSE_ENOUGH = 14;

interface Drawn {
  key: string;
  ids: readonly string[];
  lat: number;
  lng: number;
  xml: string;
  label: string;
  z: number;
}

function drawPins(pins: readonly MapPin[], zoom: number, selectedId: string | null, marks: ReadonlyMap<string, Mark>, words: AppleMapProps['words']): Drawn[] {
  const byId = new Map(pins.map((pin) => [pin.id, pin]));
  return gather(pins, zoom).flatMap((pile): Drawn[] => {
    const members = pile.ids.flatMap((id) => byId.get(id) ?? []);
    if (members.length === 0) return [];
    const z = Math.round((90 - pile.lat) * 1000);
    if (members.length === 1) {
      const pin = members[0];
      return [
        {
          key: pin.id,
          ids: pile.ids,
          lat: pin.lat,
          lng: pin.lng,
          xml: pinSvg({ mark: markOf(marks, pin.cuisine), done: pin.done, next: pin.next, selected: pin.id === selectedId }),
          label: pinLabel(pin.title, { cuisine: pin.cuisine, done: pin.done, doneWord: words?.done ?? '', todoWord: words?.todo ?? '', next: pin.next }),
          z: pin.id === selectedId ? 1_000_000 : z,
        },
      ];
    }
    const first = members[0].cuisine?.trim().toLowerCase();
    const same = first && members.every((one) => one.cuisine?.trim().toLowerCase() === first);
    const chosen = members.some((one) => one.id === selectedId);
    return [
      {
        key: pile.key,
        ids: pile.ids,
        lat: pile.lat,
        lng: pile.lng,
        xml: pileSvg(members.length, { mark: same ? markOf(marks, members[0].cuisine) : undefined, allDone: members.every((one) => one.done), selected: chosen }),
        label: `${members.length} together: ${members
          .slice(0, 3)
          .map((one) => one.title)
          .join(', ')}${members.length > 3 ? ' and more' : ''}`,
        z: chosen ? 1_000_000 : z + 1,
      },
    ];
  });
}

export default function AppleMap(props: AppleMapProps) {
  const { width, height, pins, selectedId, flight, home, covered, dropping, onPressPin, onPressPile, onPressMap, onRest, children } = props;
  const map = useRef<MapView>(null);
  const size = useMemo(() => ({ width, height }), [width, height]);
  const [level, setLevel] = useState(() => pileLevel(home.zoom));
  const zoomNow = useRef(home.zoom);

  // Where the map starts is read once: after that it is the person's to move.
  const [initialRegion] = useState(() => regionOf(home, size, covered));

  const ownMarks = useMemo(() => marksFor(pins.flatMap((pin) => (pin.cuisine ? [pin.cuisine] : []))), [pins]);
  const marks = props.marks ?? ownMarks;
  const drawn = useMemo(() => drawPins(pins, level, selectedId, marks, props.words), [pins, level, selectedId, marks, props.words]);

  // A marker is a picture of its view, taken while `tracksViewChanges` is on. It is left on for a
  // moment after anything about the pins changes, then turned off so that panning stays smooth.
  const [pictured, setPictured] = useState<Drawn[] | null>(null);
  const tracking = pictured !== drawn;
  useEffect(() => {
    const timer = setTimeout(() => setPictured(drawn), 500);
    return () => clearTimeout(timer);
  }, [drawn]);

  const flown = useRef<number | null>(null);
  useEffect(() => {
    if (!flight || flown.current === flight.n || flight.to.length === 0) return;
    flown.current = flight.n;
    let region: Region | null = null;
    if (flight.to.length === 1) {
      region = regionAt(flight.to[0], flight.zoom ?? Math.max(zoomNow.current, CLOSE_ENOUGH), size, covered);
    } else {
      const camera = fit(flight.to, size, { covered, closest: 17 });
      region = camera && regionOf(camera, size, covered);
    }
    if (region) map.current?.animateToRegion(region, 600);
  }, [flight, size, covered]);

  const pressMap = (event: MapPressEvent) => {
    const { coordinate, action } = event.nativeEvent;
    if (action === 'marker-press' || !coordinate) return;
    onPressMap({ lat: coordinate.latitude, lng: coordinate.longitude });
  };

  const pressPin = (one: Drawn) => {
    if (one.ids.length === 1) {
      onPressPin(one.ids[0]);
      return;
    }
    const members = pins.filter((pin) => one.ids.includes(pin.id));
    const camera = inseparable(members) || zoomNow.current >= 19 ? null : fit(members, size, { covered, closest: 19 });
    if (!camera) onPressPile(one.ids);
    else map.current?.animateToRegion(regionOf(camera, size, covered), 450);
  };

  return (
    <View style={{ width, height }}>
      <MapView
        ref={map}
        style={{ width, height }}
        initialRegion={initialRegion}
        // What is covered by the drawer and the header: the map's own middle, and Apple's name and "Legal", move clear of it.
        mapPadding={covered}
        onRegionChangeComplete={(region) => {
          const zoom = zoomOf(region, size, covered);
          zoomNow.current = zoom;
          setLevel(pileLevel(zoom));
          onRest(cameraOf(region, size, covered));
        }}
        onPress={pressMap}
        // Apple's own places are not ours to press, and would crowd the plates.
        showsPointsOfInterests={false}
        showsUserLocation={false}
        showsCompass={false}
        showsTraffic={false}
        showsIndoors={false}
        pitchEnabled={false}
        rotateEnabled={false}
        toolbarEnabled={false}
        moveOnMarkerPress={false}
        userInterfaceStyle="light"
        accessibilityLabel={dropping ? 'Apple’s map. Move it until the cross is on the place.' : 'Apple’s map'}>
        {drawn.map((one) => (
          <Marker
            key={one.key}
            identifier={one.key}
            coordinate={{ latitude: one.lat, longitude: one.lng }}
            // The plate's middle is the place: Apple's map centres a marker's view by default, Google's (Android) needs telling.
            anchor={{ x: 0.5, y: 0.5 }}
            zIndex={one.z}
            tracksViewChanges={tracking}
            stopPropagation
            onPress={() => pressPin(one)}
            accessibilityLabel={one.label}>
            <SvgXml xml={one.xml} width={PIN} height={PIN} />
          </Marker>
        ))}
      </MapView>
      {children}
    </View>
  );
}
