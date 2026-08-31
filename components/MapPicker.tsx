"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { isWithinServiceArea } from "@/lib/service-area";

const CALIFORNIA_CENTER: [number, number] = [-119.4179, 36.7783];
const CALIFORNIA_BBOX = "-124.6,32.4,-114.0,42.1"; // west,south,east,north

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

type GeocodeResult = { id: string; name: string; longitude: number; latitude: number };

type MapPickerProps = {
  latitude: number | null;
  longitude: number | null;
  onChange: (lat: number, lon: number) => void;
};

export default function MapPicker({ latitude, longitude, onChange }: MapPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markerRef = useRef<mapboxgl.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [draftLat, setDraftLat] = useState(latitude !== null ? String(latitude) : "");
  const [draftLon, setDraftLon] = useState(longitude !== null ? String(longitude) : "");

  // Checked against the real California polygon (lib/service-area.ts) — the
  // same check fetchCurrentConditions runs server-side before ever calling
  // FortyGuard — so a pin dropped outside coverage is caught here, at setup
  // time, instead of silently surfacing as "DATA UNAVAILABLE" every refresh
  // once the supervisor is already relying on the monitor page.
  const outsideServiceArea = latitude !== null && longitude !== null && !isWithinServiceArea(latitude, longitude);

  function commitDraftCoordinate(kind: "lat" | "lon", rawValue: string) {
    const lat = parseFloat(kind === "lat" ? rawValue : draftLat);
    const lon = parseFloat(kind === "lon" ? rawValue : draftLon);
    if (Number.isFinite(lat) && Number.isFinite(lon)) onChange(lat, lon);
  }

  useEffect(() => {
    if (!MAPBOX_TOKEN || !mapContainerRef.current || mapRef.current) return;

    mapboxgl.accessToken = MAPBOX_TOKEN;
    let map: mapboxgl.Map;
    try {
      map = new mapboxgl.Map({
        container: mapContainerRef.current,
        style: "mapbox://styles/mapbox/light-v11",
        center: latitude && longitude ? [longitude, latitude] : CALIFORNIA_CENTER,
        zoom: latitude && longitude ? 13 : 5.4,
      });
    } catch {
      setMapError("Map could not be loaded.");
      return;
    }

    map.on("error", () => setMapError("Map tiles could not be loaded. Check your network connection or Mapbox token."));
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");

    map.on("click", (e) => {
      placeMarker(e.lngLat.lat, e.lngLat.lng);
      onChangeRef.current(e.lngLat.lat, e.lngLat.lng);
    });

    mapRef.current = map;

    if (latitude && longitude) {
      placeMarker(latitude, longitude);
    }

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function placeMarker(lat: number, lon: number) {
    const map = mapRef.current;
    if (!map) return;

    if (!markerRef.current) {
      const marker = new mapboxgl.Marker({ draggable: true, color: "#0f2a4a" }).setLngLat([lon, lat]).addTo(map);
      marker.on("dragend", () => {
        const pos = marker.getLngLat();
        onChangeRef.current(pos.lat, pos.lng);
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLngLat([lon, lat]);
    }
  }

  function flyTo(lat: number, lon: number) {
    mapRef.current?.flyTo({ center: [lon, lat], zoom: 14 });
    placeMarker(lat, lon);
  }

  async function handleSearch(e?: React.FormEvent) {
    e?.preventDefault();
    if (!query.trim() || !MAPBOX_TOKEN) return;
    setSearching(true);
    try {
      const url = new URL(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json`);
      url.searchParams.set("access_token", MAPBOX_TOKEN);
      url.searchParams.set("bbox", CALIFORNIA_BBOX);
      url.searchParams.set("limit", "5");
      const res = await fetch(url.toString());
      const json = await res.json();
      const features: GeocodeResult[] = (json.features ?? []).map((f: { id: string; place_name: string; center: [number, number] }) => ({
        id: f.id,
        name: f.place_name,
        longitude: f.center[0],
        latitude: f.center[1],
      }));
      setResults(features);
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  }

  function selectResult(r: GeocodeResult) {
    flyTo(r.latitude, r.longitude);
    onChangeRef.current(r.latitude, r.longitude);
    setResults([]);
    setQuery(r.name);
  }

  if (!MAPBOX_TOKEN) {
    return (
      <div className="rounded-lg border border-border bg-surface p-4">
        <p className="text-sm font-medium text-foreground">Map unavailable — no Mapbox token configured.</p>
        <p className="mt-1 text-sm text-muted">
          Enter coordinates manually to continue, or set NEXT_PUBLIC_MAPBOX_TOKEN to enable the map.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-sm text-muted">
            Latitude
            <input
              type="number"
              step="any"
              value={draftLat}
              onChange={(e) => setDraftLat(e.target.value)}
              onBlur={(e) => commitDraftCoordinate("lat", e.target.value)}
              className="rounded-md border border-border bg-background px-3 py-2 text-foreground"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm text-muted">
            Longitude
            <input
              type="number"
              step="any"
              value={draftLon}
              onChange={(e) => setDraftLon(e.target.value)}
              onBlur={(e) => commitDraftCoordinate("lon", e.target.value)}
              className="rounded-md border border-border bg-background px-3 py-2 text-foreground"
            />
          </label>
        </div>
        <p className="mt-2 text-sm text-muted">
          {latitude !== null && longitude !== null
            ? `Selected: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
            : "Enter both coordinates to continue."}
        </p>
        {outsideServiceArea && (
          <p className="mt-2 rounded-md border border-status-critical-border bg-status-critical-bg px-3 py-2 text-sm text-status-critical">
            This location is outside FortyGuard&apos;s California service area — temperature data will not be
            available here. Choose a point inside California.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {/* Not a <form>: this sits inside the Worksite <form>, and nested forms
          are invalid HTML (causes a hydration error). Enter triggers search. */}
      <div className="relative">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleSearch();
            }
          }}
          placeholder="Search a California location…"
          aria-label="Search a California location"
          className="w-full rounded-md border border-border bg-surface px-3 py-2 pr-16 text-sm text-foreground shadow-sm"
        />
        {searching && <span className="absolute right-3 top-2.5 text-xs text-muted">Searching…</span>}
        {results.length > 0 && (
          <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-md border border-border bg-surface shadow-lg">
            {results.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => selectResult(r)}
                  className="block w-full px-3 py-2 text-left text-sm text-foreground hover:bg-background"
                >
                  {r.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div ref={mapContainerRef} className="h-72 w-full overflow-hidden rounded-lg border border-border" />

      {mapError && <p className="text-sm text-status-critical">{mapError}</p>}

      <p className="text-sm text-muted">
        {latitude !== null && longitude !== null
          ? `Selected: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
          : "Click the map to drop a pin, or search above."}
      </p>
      {outsideServiceArea && (
        <p className="rounded-md border border-status-critical-border bg-status-critical-bg px-3 py-2 text-sm text-status-critical">
          This location is outside FortyGuard&apos;s California service area — temperature data will not be
          available here. Choose a point inside California.
        </p>
      )}
    </div>
  );
}
