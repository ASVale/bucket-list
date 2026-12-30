import type { ComponentType } from 'react';

import type { FormId } from '@/core';
import { lazyForm, type LazyForm } from '@/ui/shell/lazyForm';

import { catalogue, resolveFormId, type FormInfo } from './catalogue';
import type { ListFormProps } from './contract';
import { withEngine } from './shared/engine';

/**
 * Form id → component. Each form's code and fonts are fetched the first time a
 * list that uses it is opened (see `lazyForm`); until then its place is held by
 * its backdrop colour. Never import a form directly from a screen: that would
 * put it back in the start-up bundle.
 *
 * The plain list is not here: the host screen renders it itself, both as the
 * back of every form and as the form for lists that have no bespoke one (it
 * needs extra props a dressed form does not get).
 *
 * To add a form: add its id to `FormId` (src/core/types.ts), describe it in
 * `catalogue.ts`, create `src/forms/<id>/index.tsx` with a default export that
 * takes `ListFormProps`, add it below, and list its fonts in `formFonts`
 * (src/theme/fonts.ts).
 */
const forms: Record<Exclude<FormId, 'plain'>, LazyForm> = {
  'cinema-tickets': lazyForm(catalogue['cinema-tickets'], () => withEngine(() => import('./cinema-tickets'))),
  'chalkboard-menu': lazyForm(catalogue['chalkboard-menu'], () => withEngine(() => import('./chalkboard-menu'))),
  'departure-board': lazyForm(catalogue['departure-board'], () => withEngine(() => import('./departure-board'))),
  'sticker-album': lazyForm(catalogue['sticker-album'], () => withEngine(() => import('./sticker-album'))),
  'beer-mats': lazyForm(catalogue['beer-mats'], () => withEngine(() => import('./beer-mats'))),
  'shadow-board': lazyForm(catalogue['shadow-board'], () => withEngine(() => import('./shadow-board'))),
  'water-vials': lazyForm(catalogue['water-vials'], () => withEngine(() => import('./water-vials'))),
  'fridge-pad': lazyForm(catalogue['fridge-pad'], () => withEngine(() => import('./fridge-pad'))),
  'tape-shelf': lazyForm(catalogue['tape-shelf'], () => withEngine(() => import('./tape-shelf'))),
  'end-credits': lazyForm(catalogue['end-credits'], () => withEngine(() => import('./end-credits'))),
  'the-hob': lazyForm(catalogue['the-hob'], () => withEngine(() => import('./the-hob'))),
  'world-map': lazyForm(catalogue['world-map'], () => withEngine(() => import('./world-map'))),
  'scarf-rail': lazyForm(catalogue['scarf-rail'], () => withEngine(() => import('./scarf-rail'))),
  'fell-skyline': lazyForm(catalogue['fell-skyline'], () => withEngine(() => import('./fell-skyline'))),
  'water-map': lazyForm(catalogue['water-map'], () => withEngine(() => import('./water-map'))),
  'bedside-books': lazyForm(catalogue['bedside-books'], () => withEngine(() => import('./bedside-books'))),
  'table-map': lazyForm(catalogue['table-map'], () => withEngine(() => import('./table-map'))),
  'contour-map': lazyForm(catalogue['contour-map'], () => withEngine(() => import('./contour-map'))),
  'parcel-pile': lazyForm(catalogue['parcel-pile'], () => withEngine(() => import('./parcel-pile'))),
  'date-due-slip': lazyForm(catalogue['date-due-slip'], () => withEngine(() => import('./date-due-slip'))),
};

export interface ResolvedForm {
  info: FormInfo;
  /** Null for the plain list, which the host renders directly. */
  Component: ComponentType<ListFormProps> | null;
}

export function getForm(id: string | null | undefined): ResolvedForm {
  const formId = resolveFormId(id);
  return {
    info: catalogue[formId],
    Component: formId === 'plain' ? null : forms[formId].Component,
  };
}

/** Fetch a form ahead of time: call it as a list is pressed. */
export function preloadForm(id: string | null | undefined): void {
  const formId = resolveFormId(id);
  if (formId !== 'plain') forms[formId].preload();
}
