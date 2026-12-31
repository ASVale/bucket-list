/**
 * Pictures of the example pubs, used by `scripts/lookup/links.mjs`. A picture is
 * taken only where an article of the same name stands within 150 m of the pub
 * and leads with a freely licensed photograph of it: by custom, its front.
 */
import { isPictureAddress, listOf, recordOf, smallText } from './clean';
import { plain } from './match';
import { getJson } from './net';

const API = 'format=json&formatversion=2&origin=*&action=query';
const NOT_A_FRONT = /interior|inside|\bbar\b|map|logo|plaque|fireplace|ceiling|window|room|\.svg$/i;

const metres = (a: number, b: number, c: number, d: number) =>
  Math.hypot((c - a) * 111_200, (d - b) * 111_200 * Math.cos((a * Math.PI) / 180));
const pubName = (title: string) => plain(title.replace(/(,.*|\s*\(.*\))$/, ''));

export async function findPub(title: string, area: string, lat: number, lng: number) {
  const found = await getJson(
    `https://en.wikipedia.org/w/api.php?${API}&generator=search&gsrlimit=8&gsrsearch=${encodeURIComponent(`${title} ${area} pub London`)}` +
      '&prop=coordinates%7Cpageimages&colimit=8&piprop=name&pilicense=free&pilimit=8',
  );
  const page = listOf(recordOf(recordOf(found).query).pages).map(recordOf).find((one) => {
    const at = recordOf(listOf(one.coordinates)[0]);
    return (
      pubName(String(one.title)) === pubName(title) &&
      metres(lat, lng, Number(at.lat), Number(at.lon)) <= 150
    );
  });
  const file = typeof page?.pageimage === 'string' ? page.pageimage : null;
  if (!file || NOT_A_FRONT.test(file.replace(/_/g, ' '))) return null;
  const about = await getJson(
    `https://commons.wikimedia.org/w/api.php?${API}&titles=${encodeURIComponent(`File:${file}`)}` +
      '&prop=imageinfo&iiprop=url%7Cextmetadata&iiurlwidth=500&iiextmetadatafilter=Artist%7CLicenseShortName',
  );
  const info = recordOf(listOf(recordOf(listOf(recordOf(recordOf(about).query).pages)[0]).imageinfo)[0]);
  const meta = recordOf(info.extmetadata);
  const words = (key: string) =>
    smallText(String(recordOf(meta[key]).value ?? '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").replace(/\s+/g, ' '));
  const artist = words('Artist');
  const licence = words('LicenseShortName');
  const url = String(info.thumburl ?? info.url).split('?')[0];
  if (!artist || !licence || !isPictureAddress(url) || typeof info.descriptionurl !== 'string') return null;
  return {
    url,
    source: 'commons',
    sourceUrl: info.descriptionurl,
    credit: `Photo: ${artist}, ${licence}, Wikimedia Commons.`,
  };
}
