import assert from "node:assert/strict";
import test from "node:test";
import { buildDayMap, locationsFromGoogleMapsUrl as read } from "../lib/day-map.mjs";

const route = "https://www.google.com/maps/dir/Aomori+Station/Hotel/data=!4m14!4m13!1m5!1m1!19sA!2m2!1d140.7342745!2d40.828846!1m5!1m1!19sB!2m2!1d140.7402!2d40.8251!3e2?entry=x";
const station = { lat: 40.828846, lng: 140.7342745 }, hotel = { lat: 40.8251, lng: 140.7402 };

test("coordinates are read from every Google Maps link that holds them", () => {
  assert.deepEqual(read(route), { start: station, end: hotel });
  assert.deepEqual(read("https://www.google.com/maps/dir/?api=1&origin=35.1,139.2&destination=35.3,139.4"), { start: { lat: 35.1, lng: 139.2 }, end: { lat: 35.3, lng: 139.4 } });
  assert.deepEqual(read("https://www.google.com/maps/place/Tower/@35.60,139.70,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d35.6586!4d139.7454").end, { lat: 35.6586, lng: 139.7454 });
  assert.deepEqual(read("https://www.google.co.jp/maps/place/Tower/@35.6,139.7,17z").end, { lat: 35.6, lng: 139.7 });
  assert.deepEqual(read("https://www.google.com/maps/search/?api=1&query=-33.85,151.21").end, { lat: -33.85, lng: 151.21 });
});

test("links without coordinates, or from elsewhere, give no location", () => {
  for (const url of [null, "nonsense", "https://maps.app.goo.gl/abc", "https://www.google.com/maps/dir/?api=1&origin=Oshiage&destination=Takao",
    "https://example.com/maps/search/?query=1,2", "https://www.google.com/maps/search/?query=95,200", "https://google.com.evil.example/maps/search/?query=1,2"]) {
    assert.deepEqual(read(url), { start: null, end: null }, url);
  }
  // Only one of three stops is in `data`, so it cannot be taken for the destination.
  assert.equal(read("https://www.google.com/maps/dir/A/B/C/data=!2m2!1d140.1!2d40.1").end, null);
});

test("a stop uses its saved place, then its directions, then a place its title names", () => {
  const { stops, pins } = buildDayMap({
    places: [{ id: "7", name: "Ramen Kai", latitude: 41, longitude: 141, googleMapsUrl: "https://maps.app.goo.gl/x" }],
    sources: [{ number: 1, kind: "route", url: route, routeStart: "Aomori Station", routeEnd: "Aomori Hotel" }],
    items: [
      { id: "a", title: "Lunch", start: "12:00", placeId: "7", refs: [1] },
      { id: "b", title: "Check in", start: "15:00", refs: [1] },
      { id: "c", title: "Aomori Hotel → Aomori Station", start: "16:00" },
      { id: "d", title: "Breakfast at Aomori Hotel", start: "17:00" },
      { id: "e", title: "Skipped walk", start: "18:00", skipped: true },
      { id: "f", title: "Free time", start: "19:00", refs: [99] },
    ],
  });
  assert.deepEqual(stops.map(({ id, number, at }) => [id, number, at]), [
    ["a", 1, { lat: 41, lng: 141 }], ["b", 2, hotel], ["c", 3, station], ["d", 4, hotel], ["f", 5, null],
  ]);
  assert.deepEqual(pins.map((pin) => pin.stops.map((stop) => stop.number)), [[1], [2, 4], [3]]);
  assert.equal(stops[0].url, "https://maps.app.goo.gl/x");
  assert.match(stops[1].url, /query=40\.8251,140\.7402$/);
});
