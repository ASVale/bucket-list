/**
 * Just enough XML to read a workbook: tags, their attributes and text, one
 * after another. It has no document types, defines no entities and fetches
 * nothing. Names from the file are only ever compared, never used as keys.
 */
import { SheetError } from './problem';

const damaged = () => new SheetError('damaged');

/** Refuses anything that could define an entity, wherever in the file it is. */
export function refuseDefinitions(xml: string): void {
  if (/<!(?:DOCTYPE|ENTITY|ELEMENT|ATTLIST|NOTATION)/i.test(xml)) throw new SheetError('unsafe');
}

const NAMED = new Map([['lt', '<'], ['gt', '>'], ['amp', '&'], ['quot', '"'], ['apos', "'"]]);

/** The five entities XML has built in, and characters by number. Others stay as written. */
export function unescapeXml(text: string): string {
  if (!text.includes('&')) return text;
  return text.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|\w{1,10});/gi, (whole, name: string) => {
    if (name[0] !== '#') return NAMED.get(name) ?? whole;
    const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
}

export type XmlKind = 'open' | 'close' | 'text' | 'end';

export class XmlReader {
  kind: XmlKind = 'end';
  /** Of a tag: its name without a prefix. */
  name = '';
  /** Of an opening tag: it closes itself, so no 'close' follows. */
  empty = false;
  private at = 0;
  private from = 0;
  private to = 0;
  private literal = false;

  constructor(private readonly xml: string) {
    refuseDefinitions(xml);
  }

  /** Move to the next tag or piece of text. */
  next(): XmlKind {
    const { xml } = this;
    for (;;) {
      if (this.at >= xml.length) return (this.kind = 'end');
      if (xml[this.at] !== '<') {
        const tag = xml.indexOf('<', this.at);
        this.from = this.at;
        this.to = this.at = tag < 0 ? xml.length : tag;
        this.literal = false;
        return (this.kind = 'text');
      }
      if (xml.startsWith('<!--', this.at)) this.at = this.after('-->', this.at + 4);
      else if (xml.startsWith('<?', this.at)) this.at = this.after('?>', this.at + 2);
      else if (xml.startsWith('<![CDATA[', this.at)) {
        this.from = this.at + 9;
        this.at = this.after(']]>', this.from);
        this.to = this.at - 3;
        this.literal = true;
        return (this.kind = 'text');
      } else return this.tag();
    }
  }

  private after(mark: string, from: number): number {
    const found = this.xml.indexOf(mark, from);
    if (found < 0) throw damaged();
    return found + mark.length;
  }

  private tag(): XmlKind {
    const { xml } = this;
    const closing = xml[this.at + 1] === '/';
    const start = this.at + (closing ? 2 : 1);
    let end = start;
    // A ">" inside quotes does not end the tag.
    for (let quote = ''; ; end++) {
      if (end >= xml.length) throw damaged();
      const char = xml[end];
      if (quote) {
        if (char === quote) quote = '';
      } else if (char === '"' || char === "'") quote = char;
      else if (char === '>') break;
    }
    this.at = end + 1;
    this.empty = !closing && xml[end - 1] === '/';
    let stop = start;
    while (stop < end && !/[\s/]/.test(xml[stop])) stop++;
    const name = xml.slice(start, stop);
    this.name = name.slice(name.indexOf(':') + 1);
    this.from = stop;
    this.to = end;
    return (this.kind = closing ? 'close' : 'open');
  }

  /** The text just reached. */
  text(): string {
    const text = this.xml.slice(this.from, this.to);
    return this.literal ? text : unescapeXml(text);
  }

  /** An attribute of the tag just reached, whatever its prefix. */
  attribute(name: string): string | undefined {
    // By hand and not by pattern, so that a hostile tag cannot make it crawl.
    const tag = this.xml.slice(this.from, this.to);
    for (let at = 0; at < tag.length; ) {
      const equals = tag.indexOf('=', at);
      if (equals < 0) return undefined;
      let open = equals + 1;
      while (/\s/.test(tag[open] ?? '')) open++;
      const quote = tag[open];
      if (quote !== '"' && quote !== "'") return undefined;
      const close = tag.indexOf(quote, open + 1);
      if (close < 0) return undefined;
      const key = tag.slice(at, equals).trim();
      if (key.slice(key.indexOf(':') + 1) === name) return unescapeXml(tag.slice(open + 1, close));
      at = close + 1;
    }
    return undefined;
  }
}
