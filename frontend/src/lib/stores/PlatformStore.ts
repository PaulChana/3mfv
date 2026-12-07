import {readable} from 'svelte/store';

export type Platform = 'macos' | 'windows' | 'linux';

export function platformFromUserAgent(userAgent: string): Platform {
  const lower = userAgent.toLowerCase();
  if (lower.includes('windows')) {
    return 'windows';
  }
  if (lower.includes('mac')) {
    return 'macos';
  }
  return 'linux';
}

function navigatorUserAgent(): string {
  return typeof navigator === 'undefined' ? '' : navigator.userAgent;
}

export function currentPlatform(): Platform {
  return platformFromUserAgent(navigatorUserAgent());
}

export const platform = readable<Platform>(currentPlatform());
