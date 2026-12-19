import { MapContainer, TileLayer, Marker, Popup, CircleMarker } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Custom hospital cross icon using divIcon
const hospitalIcon = L.divIcon({
  html: '<div style="background:#0F766E;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3)"><span style="color:white;font-size:20px;font-weight:bold">+</span></div>',
  className: '',
  iconSize: [32, 32],
  iconAnchor: [16, 16],
  popupAnchor: [0, -16],
});

const hospitalIconFar = L.divIcon({
  html: '<div style="background:#6B7280;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid white;box-shadow:0 2px 4px rgba(0,0,0,0.2)"><span style="color:white;font-size:16px;font-weight:bold">+</span></div>',
  className: '',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
  popupAnchor: [0, -14],
});

// Read-only hospital map with all registered hospitals + the user's blue dot.
export default function HospitalMap({ hospitals = [], userPos, center = [16.8524, 74.5815], zoom = 12, onSelect, selectedId, height = '420px' }) {
  const formatWorkingHours = (hours) => {
    if (!hours || !hours.start || !hours.end) return 'Hours not set';
    return `${hours.start} - ${hours.end}`;
  };

  return (
    <MapContainer center={center} zoom={zoom} style={{ height }} className="rounded-xl border border-gray-300">
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      />
      {userPos && (
        <CircleMarker
          center={[userPos.lat, userPos.lng]}
          radius={10}
          pathOptions={{ color: '#1d4ed8', fillColor: '#3b82f6', fillOpacity: 0.9, weight: 2 }}
        >
          <Popup>You are here</Popup>
        </CircleMarker>
      )}
      {hospitals.filter((h) => h.lat != null && h.lng != null).map((h) => (
        <Marker
          key={h.id}
          position={[h.lat, h.lng]}
          icon={h.nearby ? hospitalIcon : hospitalIconFar}
          eventHandlers={{ click: () => onSelect && onSelect(h) }}
        >
          <Popup maxWidth={250}>
            <div style={{ minWidth: '200px' }}>
              <strong style={{ fontSize: '16px' }}>{h.name}</strong><br />
              <span style={{ fontSize: '12px', color: '#666' }}>{h.type || 'Hospital'}</span><br />
              <div style={{ margin: '8px 0', fontSize: '13px' }}>
                <span style={{ fontWeight: '500' }}>Address:</span> {h.address}<br />
                {h.distanceKm != null && <><span style={{ color: '#0F766E', fontWeight: 'bold' }}>{h.distanceKm.toFixed(1)} km away</span><br /></>}
                <span style={{ fontWeight: '500' }}>Phone:</span> {h.phone || 'N/A'}
              </div>
              <div style={{ marginTop: '8px', padding: '6px', background: '#F0FDF4', borderRadius: '4px', fontSize: '13px' }}>
                <strong>Today's Hours:</strong><br />
                {formatWorkingHours(h.workingHours)}
              </div>
              {h.slotMinutes && (
                <div style={{ marginTop: '4px', fontSize: '12px', color: '#666' }}>
                  Slot: {h.slotMinutes} min · ID: {h.id}
                </div>
              )}
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
