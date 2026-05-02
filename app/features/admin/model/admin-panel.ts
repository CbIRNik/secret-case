export const ADMIN_PANEL_BASE_PATH = '/admin';

export function buildAdminPanelUrl(path = '/') {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${ADMIN_PANEL_BASE_PATH}/#${normalizedPath}`;
}
