import { apiCall, http } from './http';

export type UnlockStatus = 'pending' | 'approved' | 'rejected' | 'none';
export type VehicleStatus = 'running' | 'stopped' | 'unknown';

export type UnlockRequest = {
  id?: string;
  status: UnlockStatus;
  createdAt?: string;
};

export async function requestUnlock() {
  return apiCall<UnlockRequest>(() => http.post('/api/unlock/request'));
}

export async function getUnlockStatus() {
  return apiCall<UnlockRequest>(() => http.get('/api/unlock/status'));
}

export async function getVehicleStatus() {
  return apiCall<{ status: VehicleStatus }>(() => http.get('/api/vehicle/status'));
}

