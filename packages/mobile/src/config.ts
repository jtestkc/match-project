const WS_URL = process.env.EXPO_PUBLIC_WS_URL;
const API_URL = process.env.EXPO_PUBLIC_API_URL;

export const PROD_WS_URL = 'wss://d1dbep2flte1d0.cloudfront.net/ws';
export const PROD_API_URL = 'https://d1dbep2flte1d0.cloudfront.net';

export const config = {
  apiBaseUrl: API_URL || PROD_API_URL,
  wsUrl: WS_URL || PROD_WS_URL,
} as const;
