/**
 * Detección de WebGL — maplibre-gl lanza una excepción NO controlada si el
 * navegador no puede crear un contexto WebGL (aceleración por hardware
 * deshabilitada, GPU bloqueada, etc.). Sin detección, esa excepción tumba
 * toda la app React (pantalla en blanco).
 */
export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}
