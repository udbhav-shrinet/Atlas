'use client';

import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

interface Hotspot {
  id: string;
  name: string;
  lat: number;
  lon: number;
  neri: number;
  trend: 'up' | 'down' | 'stable';
  primary_driver: string;
}

interface WorldMapProps {
  hotspots: Hotspot[];
  className?: string;
}

export function WorldMap({ hotspots, className = '' }: WorldMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    // Use a free tile source
    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: {
        version: 8,
        sources: {
          'osm': {
            type: 'raster',
            tiles: ['https://a.tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '© OpenStreetMap contributors',
            maxzoom: 19,
          },
        },
        layers: [
          {
            id: 'background',
            type: 'background',
            paint: { 'background-color': '#0a0a0a' },
          },
          {
            id: 'osm',
            type: 'raster',
            source: 'osm',
            paint: { 'raster-opacity': 0.15, 'raster-saturation': -1 },
          },
        ],
      },
      center: [0, 20],
      zoom: 1.2,
      pitch: 0,
      bearing: 0,
      antialias: true,
      preserveDrawingBuffer: false,
    });

    mapRef.current = map;

    map.on('load', () => {
      setMapLoaded(true);

      // Add hotspot markers
      if (hotspots.length > 0) {
        // Add source
        map.addSource('hotspots', {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features: hotspots.map((h) => ({
              type: 'Feature',
              geometry: { type: 'Point', coordinates: [h.lon, h.lat] },
              properties: {
                name: h.name,
                neri: h.neri,
                trend: h.trend,
                driver: h.primary_driver,
              },
            })),
          },
        });

        // Add circle layer
        map.addLayer({
          id: 'hotspot-circles',
          type: 'circle',
          source: 'hotspots',
          paint: {
            'circle-radius': [
              'interpolate',
              ['linear'],
              ['get', 'neri'],
              0, 6,
              100, 18,
            ],
            'circle-color': [
              'interpolate',
              ['linear'],
              ['get', 'neri'],
              0, '#00cc66',
              30, '#ffaa00',
              60, '#ff8800',
              100, '#ff3333',
            ],
            'circle-opacity': 0.8,
            'circle-stroke-width': 1.5,
            'circle-stroke-color': '#0a0a0a',
          },
        });

        // Add pulse layer for trending up
        map.addLayer({
          id: 'hotspot-pulse',
          type: 'circle',
          source: 'hotspots',
          filter: ['==', ['get', 'trend'], 'up'],
          paint: {
            'circle-radius': [
              'interpolate',
              ['linear'],
              ['get', 'neri'],
              0, 12,
              100, 28,
            ],
            'circle-color': '#ffb000',
            'circle-opacity': 0.3,
            'circle-stroke-width': 0,
          },
        });

        // Add labels
        map.addLayer({
          id: 'hotspot-labels',
          type: 'symbol',
          source: 'hotspots',
          layout: {
            'text-field': ['get', 'name'],
            'text-font': ['JetBrains Mono', 'IBM Plex Mono'],
            'text-size': 10,
            'text-anchor': 'top',
            'text-offset': [0, 1.2],
            'text-allow-overlap': true,
          },
          paint: {
            'text-color': '#e8e8e8',
            'text-halo-color': '#0a0a0a',
            'text-halo-width': 1.5,
          },
        });
      }
    });

    map.on('error', (e) => {
      console.error('Map error:', e);
    });

    return () => {
      map.remove();
      mapRef.current = null;
      setMapLoaded(false);
    };
  }, [hotspots]);

  // Update hotspots when they change
  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;

    const map = mapRef.current;
    if (map.getSource('hotspots')) {
      (map.getSource('hotspots') as maplibregl.GeoJSONSource).setData({
        type: 'FeatureCollection',
        features: hotspots.map((h) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [h.lon, h.lat] },
          properties: {
            name: h.name,
            neri: h.neri,
            trend: h.trend,
            driver: h.primary_driver,
          },
        })),
      });
    }
  }, [hotspots, mapLoaded]);

  return (
    <div className={`terminal-panel relative overflow-hidden ${className}`}>
      <div className="absolute top-3 left-3 font-mono text-xs text-terminal-fg-muted uppercase tracking-wider z-10">
        GLOBAL HOTSPOTS
      </div>
      <div
        ref={mapContainerRef}
        className="w-full h-full"
        style={{ width: '100%', height: '100%' }}
        role="application"
        aria-label="Global nuclear risk hotspots map"
      />
      {!mapLoaded && (
        <div className="absolute inset-0 flex items-center justify-center font-mono text-terminal-fg-muted bg-terminal-bg-elevated z-10">
          LOADING MAP...
        </div>
      )}
      <div className="absolute bottom-3 left-3 right-3 z-10 text-[0.6rem] text-terminal-fg-muted text-center">
        Tile data © OpenStreetMap contributors
      </div>
    </div>
  );
}