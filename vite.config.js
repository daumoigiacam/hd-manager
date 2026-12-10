import { designGate } from './development/hd-manager/application/scripts/helpers/design-chrome.mjs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import {employeeHomeDomainPlugin} from './scripts/helpers/employee-home-domain-extraction.mjs';
import {selectVendorChunk} from './scripts/helpers/vendor-chunks.mjs';

const previewFirebaseConfig = {
  apiKey: 'preview-api-key',
  projectId: 'preview-project',
  appId: 'preview-app-id'
};

const defaultCloudFirebaseConfig = {
  apiKey: 'AIzaSyArlXDv5D_u1nSsZfK_hiytCZP5ifRczVs',
  authDomain: 'hd-manager-c5839.firebaseapp.com',
  projectId: 'hd-manager-c5839',
  storageBucket: 'hd-manager-c5839.firebasestorage.app',
  messagingSenderId: '644131886856',
  appId: '1:644131886856:web:f8d9b0713c4ba842d97ebd',
  measurementId: 'G-VL3C6P5RH4'
};
const defaultProductionAppId = 'hd-manager-production';

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  const builtAt = new Date().toISOString();
  const buildId = `${env.GITHUB_SHA || env.VITE_HD_BUILD_ID || `${env.npm_package_version || 'local'}-${Date.now()}`}`
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '-');
  const allowPreviewBuild = env.VITE_ALLOW_PREVIEW_BUILD === 'true';
  const usePreviewData = env.VITE_DATA_MODE === 'preview' && (mode !== 'production' || allowPreviewBuild);
  // Opt-in diagnostic build only. Never ship the profiling React runtime to cloud users.
  const profileInteractions = usePreviewData && env.VITE_PERFORMANCE_PROFILE === 'true';
  const vpsDataMode = `${env.VITE_DATA_MODE || ''}`.trim();
  const devApiProxyTarget = `${env.HD_MANAGER_DEV_API_PROXY_TARGET || ''}`
    .trim()
    .replace(/\/+$/, '');
  // Only staging is allowed to replace the legacy Firebase core. A production
  // VPS flag is a compatibility mode: it keeps Firebase Auth/Firestore live so
  // unsupported VPS resources can never make the whole application unavailable.
  const isVpsStagingBuild = vpsDataMode === 'vps-staging';
  const useCloudData = !usePreviewData && !isVpsStagingBuild;
  const readWorkerEnabled = useCloudData && env.VITE_FIRESTORE_READ_WORKER === 'true';
  if (isVpsStagingBuild && !`${env.VITE_API_BASE_URL || ''}`.trim()) {
    throw new Error('VITE_API_BASE_URL is required when VITE_DATA_MODE=vps-staging.');
  }
  const cloudFirebaseConfig = {
    apiKey: env.VITE_FIREBASE_API_KEY || defaultCloudFirebaseConfig.apiKey,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || defaultCloudFirebaseConfig.authDomain,
    projectId: env.VITE_FIREBASE_PROJECT_ID || defaultCloudFirebaseConfig.projectId,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || defaultCloudFirebaseConfig.storageBucket,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || defaultCloudFirebaseConfig.messagingSenderId,
    appId: env.VITE_FIREBASE_APP_ID || defaultCloudFirebaseConfig.appId,
    measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || defaultCloudFirebaseConfig.measurementId
  };
  const firebaseConfig = useCloudData
    ? cloudFirebaseConfig
    : (usePreviewData ? previewFirebaseConfig : {});
  const dataAppId = usePreviewData
    ? (env.VITE_HD_APP_ID || 'preview-app')
    : (isVpsStagingBuild ? 'hd-manager-vps-staging' : (env.VITE_HD_APP_ID || defaultProductionAppId));
  const firebaseAliases = useCloudData
    ? {}
    : {
        'firebase/app': fileURLToPath(new URL('./src/mocks/firebase-app.js', import.meta.url)),
        'firebase/auth': fileURLToPath(new URL('./src/mocks/firebase-auth.js', import.meta.url)),
        'firebase/firestore': fileURLToPath(new URL('./src/mocks/firebase-firestore.js', import.meta.url)),
        'firebase/performance': fileURLToPath(new URL('./src/mocks/firebase-performance.js', import.meta.url)),
        './services/identityCenter.js': fileURLToPath(new URL('./src/mocks/identity-center-vps.js', import.meta.url))
      };
  const identityCenterAlias = fileURLToPath(new URL(
    (usePreviewData || isVpsStagingBuild) ? './src/mocks/identity-center-vps.js' : './src/services/identityCenter.js',
    import.meta.url,
  ));
  const runtimeAliases = {
    ...firebaseAliases,
    '@hd/personal-home-worker': fileURLToPath(new URL(
      useCloudData&&env.VITE_PERSONAL_HOME_WORKER==='true' ? './src/services/personalHomeWorkerFactory.js' : './src/mocks/personalHomeWorkerFactory.js',import.meta.url,
    )),
    '@hd/personal-home-values': fileURLToPath(new URL(
      useCloudData ? './src/services/firestoreNativeWireValues.js' : './src/mocks/personalHomeValues.js',import.meta.url,
    )),
    '@hd/firestore-read-worker': fileURLToPath(new URL(
      readWorkerEnabled ? './src/services/firestoreReadWorkerFactory.js' : './src/mocks/firestoreReadWorkerFactory.js', import.meta.url,
    )),
    '@hd/firestore-worker-values': fileURLToPath(new URL(
      readWorkerEnabled ? './src/services/firestoreWorkerValues.js' : './src/mocks/firestoreWorkerValues.js', import.meta.url,
    )),
    ...(profileInteractions ? {
      'react-dom/client': fileURLToPath(new URL('./node_modules/react-dom/profiling.js', import.meta.url)),
    } : {}),
    '@hd/identity-center': identityCenterAlias,
    '@hd/hd-connect-runtime': fileURLToPath(new URL(
      isVpsStagingBuild ? './src/api/hdConnectStaging.js' : './src/config/firebase-only-runtime.js',
      import.meta.url,
    )),
    '@hd/firebase-runtime': fileURLToPath(new URL(
      isVpsStagingBuild ? './src/mocks/firebase-runtime-vps.js' : './src/config/firebase-runtime.js',
      import.meta.url,
    )),
    '@hd/client-runtime': fileURLToPath(new URL(
      isVpsStagingBuild ? './src/mocks/client-runtime-vps.js' : './src/config/client-runtime.js',
      import.meta.url,
    )),
    '@hd/firebase-rest-runtime': fileURLToPath(new URL(
      isVpsStagingBuild ? './src/mocks/firebase-rest-runtime-vps.js' : './src/config/firebase-rest-runtime.js',
      import.meta.url,
    )),
    '@hd/firebase-backup-values': fileURLToPath(new URL(
      useCloudData ? './src/services/firebaseBackupValues.js' : './src/mocks/firebase-backup-values.js',
      import.meta.url,
    )),
  };
  const releaseManifestPlugin = {
    name: 'hd-manager-release-manifest',
    transformIndexHtml(html) {
      return html.replaceAll('__HD_MANAGER_BUILD_ID__', buildId);
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: `${JSON.stringify({ buildId, builtAt })}\n`
      });
    }
  };

  return {
    plugins: [designGate(), react(), releaseManifestPlugin],
    base: './',
    // Only the API-only staging bundle omits the legacy Firebase/provider
    // surface. Production compatibility mode keeps the proven Firebase path.
    envPrefix: isVpsStagingBuild
      ? ['VITE_API_BASE_URL', 'VITE_DATA_MODE', 'VITE_HD_BUILD_ID']
      : 'VITE_',
    define: {
      __firebase_config: JSON.stringify(JSON.stringify(firebaseConfig)),
      __app_id: JSON.stringify(dataAppId),
      'import.meta.env.VITE_HD_BUILD_ID': JSON.stringify(buildId)
    },
    resolve: {
      alias: runtimeAliases
    },
    worker: { format: 'iife', plugins:()=>[employeeHomeDomainPlugin(),employeeHomeDomainPlugin('@hd/online-home-payroll',['buildDashboardPayrollCostRows','getDateKeyFromAnyValue','normalizeEmployeeReviewMonthKey'])], rollupOptions: { output: { inlineDynamicImports: true } } },
    // This workspace also contains installers, backups and other websites.
    // Scan only HD Manager's entry, while still discovering its imported deps.
    optimizeDeps: {
      entries: ['index.html']
    },
    build: {
      // The Android 10 acceptance device ships WebView 74. Lower optional
      // chaining/nullish coalescing too, before that runtime parses any module.
      target: ['chrome74', 'es2019'],
      chunkSizeWarningLimit: 3200,
      cssCodeSplit: true,
      minify: 'esbuild',
      sourcemap: profileInteractions,
      rollupOptions: {
        output: {
          onlyExplicitManualChunks:true,
          manualChunks:selectVendorChunk
        }
      }
    },
    server: {
      host: '127.0.0.1',
      port: 5173,
      proxy: devApiProxyTarget
        ? {
            '/api': {
              target: devApiProxyTarget,
              changeOrigin: true,
              secure: true
            }
          }
        : undefined,
      watch: {
        ignored: [
          '**/android/**',
          '**/dist/**',
          '**/release/**',
          '**/backups/**',
          '**/node_modules/**',
          '**/.firebase/**',
          '**/.gradle-home/**',
          '**/.gradle/**',
          '**/test-results/**',
          '**/tmp-*/**',
          '**/*.apk',
          '**/*.exe'
        ]
      }
    }
  };
});
