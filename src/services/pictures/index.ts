/**
 * The person's own pictures. They are kept on this device and nowhere else:
 * nothing here, or that uses it, sends one anywhere. See docs/privacy/data-map.md.
 */
export { choosePicture, hasCamera, openPhoneSettings, takePicture, type Picked } from './chooser';
export { bringIn, PictureError, type BadPicture, type Chosen, type Negative } from './darkroom';
export {
  eraseAllPictures,
  forgetPictures,
  keepPicture,
  NoRoomError,
  picturesKept,
  sweepPictures,
  watchPictures,
  type Usage,
} from './keeping';
export { find as findPicture, read as readPicture } from './look';
export { discard as discardPicture } from './shelf';
