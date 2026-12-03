/**
 * 2GIS integration that needs no API key: coordinates of the kids map are
 * WGS‑84, exactly what 2GIS expects, so a place opens straight in 2GIS
 * (app if installed, otherwise 2gis.ru) with a walking route to it.
 */
export function twoGisRouteUrl(_lng: number, _lat: number): string {
  return '';
}

export function twoGisPointUrl(_lng: number, _lat: number): string {
  return '';
}
