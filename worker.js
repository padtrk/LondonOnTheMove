// Passes one London bus route's live positions from the Bus Open Data Service (BODS)
// to the map. Browsers can't ask BODS directly, and the key has to stay hidden.
// Use: /?route=55
//
// TFLO is TfL's own feed and carries every London route. Match on PublishedLineName
// (the number on the bus), never LineRef: the 55's LineRef is 444.

const FEED = 'https://data.bus-data.dft.gov.uk/api/v1/datafeed/?operatorRef=TFLO&api_key=';
const CACHE_SECONDS = 15;

export default {
  async fetch(request, env, ctx) {
    const route = (new URL(request.url).searchParams.get('route') || '26').toUpperCase();
    if (!/^[A-Z0-9]{1,5}$/.test(route)) return json({ error: 'not a bus route' }, 400);
    if (!env.BODS_API_KEY) return json({ error: 'BODS_API_KEY is not set' }, 500);

    const cacheKey = new Request('https://cache.internal/route-' + route);
    const cached = await caches.default.match(cacheKey);
    if (cached) return cached;

    const feed = await fetch(FEED + encodeURIComponent(env.BODS_API_KEY));
    if (!feed.ok) return json({ error: 'BODS returned ' + feed.status }, 502);

    const vehicles = readVehicles(await feed.text(), route);
    const response = json({ route, fetchedAt: new Date().toISOString(), count: vehicles.length, vehicles });
    response.headers.set('Cache-Control', 'public, max-age=' + CACHE_SECONDS);
    ctx.waitUntil(caches.default.put(cacheKey, response.clone()));
    return response;
  },
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
  });
}

export function readVehicles(xml, route) {
  const vehicles = new Map();   // by bus, so none appears twice
  for (const bus of xml.split(/<VehicleActivity[ >]/).slice(1)) {
    if (pick(bus, 'PublishedLineName').toUpperCase() !== route) continue;
    const lat = parseFloat(pick(bus, 'Latitude'));
    const lon = parseFloat(pick(bus, 'Longitude'));
    if (!lat || !lon) continue;   // a bus with no fix reports 0, 0
    const vehicleRef = pick(bus, 'VehicleRef');
    vehicles.set(vehicleRef, {
      vehicleRef, route, lat, lon,
      directionRef: pick(bus, 'DirectionRef'),
      destinationName: pick(bus, 'DestinationName'),
      recordedAt: pick(bus, 'RecordedAtTime'),
    });
  }
  return [...vehicles.values()];
}

function pick(xml, tag) {
  const found = xml.match(new RegExp('<' + tag + '(?: [^>]*)?>([^<]*)<'));
  return found ? found[1].trim() : '';
}
