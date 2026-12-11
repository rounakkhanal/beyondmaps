import pashupatinath from './pashupatinath.json';
import boudhanath from './boudhanath.json';
import swayambhunath from './swayambhunath.json';
import kathmanduDurbar from './kathmandu-durbar.json';
import patanDurbar from './patan-durbar.json';
import bhaktapurDurbar from './bhaktapur-durbar.json';
import changuNarayan from './changu-narayan.json';

export const sites = [
  pashupatinath,
  boudhanath,
  swayambhunath,
  kathmanduDurbar,
  patanDurbar,
  bhaktapurDurbar,
  changuNarayan,
];
export const siteById = new Map(sites.map((site) => [site.id, site]));
