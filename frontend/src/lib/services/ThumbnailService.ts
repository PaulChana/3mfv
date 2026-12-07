import {invoke} from '@tauri-apps/api/core';

const urls = new Map<string, Promise<string | null>>();

function key(path: string, plate: number, modified: number): string {
  return `${path}\u0000${plate}\u0000${modified}`;
}

async function fetchThumbnail(
  path: string,
  plate: number,
  modified: number
): Promise<string | null> {
  try {
    const bytes = await invoke<ArrayBuffer>('get_thumbnail', {
      path,
      plate,
      modified,
    });
    return URL.createObjectURL(new Blob([bytes], {type: 'image/png'}));
  } catch (error) {
    console.warn(`No thumbnail for ${path}:`, error);
    return null;
  }
}

export function thumbnailUrl(
  path: string,
  modified: number,
  plate = 0
): Promise<string | null> {
  const entry = key(path, plate, modified);
  let url = urls.get(entry);
  if (!url) {
    url = fetchThumbnail(path, plate, modified);
    urls.set(entry, url);
  }
  return url;
}

export function forgetThumbnails(): void {
  for (const url of urls.values()) {
    void url.then((value) => value && URL.revokeObjectURL(value));
  }
  urls.clear();
}
