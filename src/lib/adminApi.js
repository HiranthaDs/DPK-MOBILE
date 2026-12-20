import { CONFIG } from '../config';

export const SHEET_SPACE = '     ';
export const DEFAULT_ADMIN_PASSWORD = 'DPK@2026';

export function hasAppsScriptBridge() {
  return typeof google !== 'undefined' && Boolean(google.script?.run);
}

// The same UI works on the storefront and inside Apps Script's HTML service.
export async function adminRequest(action, accessKey, payload = {}) {
  const request = { ...payload, action, accessKey };
  let result;
  if (hasAppsScriptBridge()) {
    result = await new Promise((resolve, reject) => {
      google.script.run.withSuccessHandler(resolve).withFailureHandler((error) => {
        reject(new Error(error?.message || 'Apps Script could not complete the request.'));
      }).handleAdminRequest(request);
    });
  } else {
    if (!CONFIG.adminApiUrl) throw new Error('Add VITE_GOOGLE_APPS_SCRIPT_URL to connect administration.');
    const response = await fetch(CONFIG.adminApiUrl, {
      method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(request),
    });
    if (!response.ok) throw new Error(`The admin service returned HTTP ${response.status}.`);
    try { result = await response.json(); }
    catch { throw new Error('The admin service did not return JSON. Redeploy Code.gs as a web app accessible to Anyone.'); }
  }
  if (!result?.ok) throw new Error(result?.error || (action === 'authenticate' ? 'The admin password is incorrect.' : 'The admin request failed.'));
  return result;
}

export function fetchCloudflareAnalytics(accessKey, days = 7) {
  return adminRequest('cloudflareAnalytics', accessKey, { days });
}

export function sheetSafeText(value) {
  return String(value ?? '')
    .replace(/\r\n|\r|\n/g, SHEET_SPACE)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim();
}

function sanitizeDeep(value) {
  if (typeof value === 'string') return sheetSafeText(value);
  if (Array.isArray(value)) return value.map(sanitizeDeep);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, sanitizeDeep(item)]));
  }
  return value;
}

export async function saveProductToSheet(product, accessKey, createOnly = false) {
  if (!accessKey.trim()) throw new Error('Enter the admin access key.');
  return adminRequest('upsertProduct', accessKey, { createOnly: Boolean(createOnly), product: sanitizeDeep(product) });
}

export async function authenticateAdmin(accessKey) {
  if (!accessKey) throw new Error('Enter the admin password.');
  if (!CONFIG.adminApiUrl && !hasAppsScriptBridge()) {
    if (accessKey !== DEFAULT_ADMIN_PASSWORD) throw new Error('The admin password is incorrect.');
    return { ok: true, setupMode: true };
  }
  return adminRequest('authenticate', accessKey);
}

export async function fetchAdminProducts(accessKey) {
  if (!CONFIG.adminApiUrl && !hasAppsScriptBridge()) return [];
  const result = await adminRequest('listProducts', accessKey);
  return Array.isArray(result.products) ? result.products : [];
}

function readImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.readAsDataURL(file);
  });
}

export async function uploadProductImage(file, accessKey, productId = 'PRODUCT') {
  if (!CONFIG.adminApiUrl && !hasAppsScriptBridge()) throw new Error('Connect VITE_GOOGLE_APPS_SCRIPT_URL before uploading images.');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file?.type)) throw new Error('Upload a JPG, PNG or WebP image.');
  if (file.size > 5 * 1024 * 1024) throw new Error(`${file.name} is larger than 5 MB.`);
  const data = await readImageFile(file);
  return adminRequest('uploadImage', accessKey, { file: { name: file.name, mimeType: file.type, data, productId } });
}

export async function archiveProductInSheet(productId, accessKey) {
  return adminRequest('archiveProduct', accessKey, { productId: sheetSafeText(productId) });
}
