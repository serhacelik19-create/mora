export const API_URL = process.env.EXPO_PUBLIC_API_URL?.trim() || 'http://localhost:3000';
export const isRemoteBackendConfigured = Boolean(process.env.EXPO_PUBLIC_API_URL?.trim());
