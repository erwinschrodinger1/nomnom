import bundled from '../../website/foods.json';
import { getKv, setKv } from './db';

// To ship a database update: edit website/foods.json, bump "version", set "notes", deploy the website.
const URL = 'https://nomnom.nirjalbhurtel.com.np/foods.json';

const strList = xs => Array.isArray(xs) && xs.every(x => typeof x === 'string' && x.trim());
const valid = d =>
  d && Number.isInteger(d.version) && d.foods && typeof d.foods === 'object' && Object.values(d.foods).every(strList) &&
  (d.dishes === undefined || (typeof d.dishes === 'object' && Object.values(d.dishes).every(strList))) &&
  (d.cuisines === undefined || (typeof d.cuisines === 'object' && Object.values(d.cuisines).every(strList)));

// Newest of downloaded vs bundled, so an app release with newer bundled data still wins.
export function loadFoods() {
  let saved = null;
  try { saved = JSON.parse(getKv('foods')); } catch {}
  return valid(saved) && saved.version > bundled.version ? saved : bundled;
}

// The remote database if it is newer than what we have, else null. Offline / bad data keeps what we have.
export async function checkForUpdate() {
  try {
    const res = await fetch(URL, { cache: 'no-store' });
    const data = await res.json();
    return res.ok && valid(data) && data.version > loadFoods().version ? data : null;
  } catch {
    return null;
  }
}

export const applyUpdate = data => setKv('foods', JSON.stringify(data));
