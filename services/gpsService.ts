import { apiCall, http } from './http';

export type GpsPayload = {
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  timestamp: string;
};

export async function sendGpsUpdate(payload: GpsPayload) {
  return apiCall<{ ok: boolean }>(() => http.post('/api/gps/update', payload));
}

