import { api } from './apiClient';

export const loginAPI = async (data: any) => {
  return await api.post('/auth/login', data);
};

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmNewPassword: string;
}

export const changePasswordAPI = async (data: ChangePasswordPayload) => {
  return await api.post('/auth/change-password', data);
};

export const refreshTokenAPI = async () => {
  const Cookies = await import('js-cookie');
  const refreshToken = Cookies.default.get("refreshToken");
  
  if (!refreshToken) {
    throw new Error("No refresh token available");
  }
  
  return await api.post('/auth/refresh-token', { refreshToken }, { skipAuth: true, skipLoading: true } as any);
};
