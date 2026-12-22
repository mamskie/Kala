export const firebaseConfig = {
  apiKey: "AIzaSyBLrZDshO4pDA3PfN7NA2smd-3e3_gC-Sc",
  authDomain: "kala-me.firebaseapp.com",
  projectId: "kala-me",
  storageBucket: "kala-me.firebasestorage.app",
  messagingSenderId: "7337345023",
  appId: "1:7337345023:web:155e74a6f607f42373b1ca",
};
const productionDomain = "kala.mamskie.dev";
// Gallery hosts are one level under mamskie.dev (slug-kala.mamskie.dev) so the
// free Cloudflare Universal certificate (*.mamskie.dev) covers them; a second
// level (slug.kala.mamskie.dev) would need a paid certificate.
export const gallerySuffix = "-kala.mamskie.dev";
const host = globalThis.location?.hostname;
export const galleryDomain = host === productionDomain || host?.endsWith(gallerySuffix)
  ? productionDomain : "";
