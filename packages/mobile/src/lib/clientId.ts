let clientId: string | null = null;

export function getClientId(): string {
  if (!clientId) {
    clientId = `client_${Math.random().toString(36).slice(2, 11)}`;
  }
  return clientId;
}
