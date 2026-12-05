import dns from 'node:dns/promises';
import net from 'node:net';
import { AppError } from '../utils/AppError.js';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
]);

/**
 * Returns true if an IPv4 or IPv6 address is private, loopback, link-local, or reserved.
 * @param {string} ip
 */
export function isPrivateOrReservedIp(ip) {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 (loopback)
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / cloud metadata)
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('::ffff:')) {
      const mapped = normalized.slice('::ffff:'.length);
      if (net.isIPv4(mapped)) return isPrivateOrReservedIp(mapped);
    }
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // ULA fc00::/7
    if (normalized.startsWith('fe80')) return true; // Link-local fe80::/10
    return false;
  }

  return true;
}

/**
 * Validate a URL for safe server-side fetching (SSRF protection).
 * Only allows http/https and rejects localhost/private/reserved IPs.
 * @param {string} rawUrl
 * @param {{ resolveDns?: (hostname: string) => Promise<Array<{ address: string }>> }} [opts]
 */
export async function validateSafeUrl(rawUrl, opts = {}) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new AppError('Invalid URL format', 400);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new AppError('Only http and https URLs are allowed', 400);
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!hostname || BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith('.local')) {
    throw new AppError('Access to local or private hosts is blocked', 400);
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new AppError('Access to private IP addresses is blocked', 400);
    }
    return parsed;
  }

  const lookup = opts.resolveDns ?? ((host) => dns.lookup(host, { all: true }));
  let records;
  try {
    records = await lookup(hostname);
  } catch {
    throw new AppError('Unable to resolve URL hostname', 400);
  }

  if (!records || records.length === 0) {
    throw new AppError('Unable to resolve URL hostname', 400);
  }

  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new AppError('URL resolves to a private or blocked IP address', 400);
    }
  }

  return parsed;
}

