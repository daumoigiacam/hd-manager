const apps = new Map();

export function initializeApp(config, name = 'preview-app') {
  if (!apps.has(name)) apps.set(name, { name, config });
  return apps.get(name);
}

export function getApps() {
  return Array.from(apps.values());
}
