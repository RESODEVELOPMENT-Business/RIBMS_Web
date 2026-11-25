import { apiClient } from './apiClient';

export type SplashCampaignItem = {
  id: number;
  brandId: number;
  title: string;
  mediaType: 'Image' | 'Video';
  mediaUrl: string;
  thumbnailUrl?: string | null;
  storageObjectKey?: string | null;
  durationSeconds: number;
  allowSkip: boolean;
  actionType: string;
  actionTargetKey?: string | null;
  actionTargetId?: number | null;
  actionExternalUrl?: string | null;
  startDate: string;
  endDate: string;
  priority: number;
  isActive: boolean;
  status: 'Running' | 'Upcoming' | 'Ended' | 'Inactive';
  createdAt: string;
  updatedAt: string;
};

export type SaveSplashCampaignPayload = {
  title: string;
  mediaType: 'Image' | 'Video';
  mediaUrl: string;
  thumbnailUrl?: string | null;
  storageObjectKey?: string | null;
  durationSeconds: number;
  allowSkip: boolean;
  actionType: string;
  actionTargetKey?: string | null;
  actionTargetId?: number | null;
  actionExternalUrl?: string | null;
  startDate: string;
  endDate: string;
  priority: number;
  isActive: boolean;
};

export type FrequencyMode = 'OncePerDay' | 'EveryLaunch';

export type SplashBrandConfig = {
  brandId: number;
  defaultMediaUrl?: string | null;
  defaultMediaType: 'Image' | 'Video';
  defaultActionType: string;
  defaultActionTargetKey?: string | null;
  defaultActionTargetId?: number | null;
  frequencyMode: FrequencyMode;
  isActive: boolean;
  updatedAt: string;
};

export type SaveSplashConfigPayload = {
  defaultMediaUrl?: string | null;
  defaultMediaType: 'Image' | 'Video';
  defaultActionType: string;
  defaultActionTargetKey?: string | null;
  defaultActionTargetId?: number | null;
  frequencyMode: FrequencyMode;
  isActive: boolean;
};

type ApiResponse<T> = { status?: number; data?: T; message?: string };

const ADMIN_SPLASH_CAMPAIGNS_ENDPOINT = '/admin/splash-campaigns';
const ADMIN_SPLASH_CONFIG_ENDPOINT = '/admin/splash-config';

export const getSplashCampaigns = async (
  status?: string,
): Promise<ApiResponse<SplashCampaignItem[]>> => {
  const query =
    status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
  return apiClient<ApiResponse<SplashCampaignItem[]>>(
    `${ADMIN_SPLASH_CAMPAIGNS_ENDPOINT}${query}`,
  );
};

export const createSplashCampaign = async (
  payload: SaveSplashCampaignPayload,
): Promise<ApiResponse<{ id: number }>> => {
  return apiClient<ApiResponse<{ id: number }>>(
    ADMIN_SPLASH_CAMPAIGNS_ENDPOINT,
    {
      method: 'POST',
      body: JSON.stringify(payload),
      headers: { 'Content-Type': 'application/json' },
    },
  );
};

export const updateSplashCampaign = async (
  id: number,
  payload: SaveSplashCampaignPayload,
): Promise<ApiResponse<void>> => {
  return apiClient<ApiResponse<void>>(
    `${ADMIN_SPLASH_CAMPAIGNS_ENDPOINT}/${id}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
      headers: { 'Content-Type': 'application/json' },
    },
  );
};

export const deleteSplashCampaign = async (
  id: number,
): Promise<ApiResponse<void>> => {
  return apiClient<ApiResponse<void>>(
    `${ADMIN_SPLASH_CAMPAIGNS_ENDPOINT}/${id}`,
    {
      method: 'DELETE',
    },
  );
};

export const getSplashConfig = async (): Promise<
  ApiResponse<SplashBrandConfig>
> => {
  return apiClient<ApiResponse<SplashBrandConfig>>(
    ADMIN_SPLASH_CONFIG_ENDPOINT,
  );
};

export const saveSplashConfig = async (
  payload: SaveSplashConfigPayload,
): Promise<ApiResponse<void>> => {
  return apiClient<ApiResponse<void>>(
    ADMIN_SPLASH_CONFIG_ENDPOINT,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
      headers: { 'Content-Type': 'application/json' },
    },
  );
};

export const uploadSplashMedia = async (
  file: File,
  mediaType?: 'Image' | 'Video',
): Promise<
  ApiResponse<{ storageObjectKey: string; mediaUrl: string; mediaType: string }>
> => {
  const form = new FormData();
  form.append('file', file);
  if (mediaType) {
    form.append('mediaType', mediaType);
  }
  return apiClient<
    ApiResponse<{ storageObjectKey: string; mediaUrl: string; mediaType: string }>
  >(`${ADMIN_SPLASH_CAMPAIGNS_ENDPOINT}/upload`, {
    method: 'POST',
    body: form,
  });
};
