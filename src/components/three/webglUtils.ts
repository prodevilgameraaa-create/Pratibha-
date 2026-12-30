import type * as THREE from 'three';

export interface WebGLCapabilitiesReport {
  supported: boolean;
  isSoftwareGl: boolean;
  isLowEnd: boolean;
}

let cachedReport: WebGLCapabilitiesReport | null = null;

export function inspectWebGLCapabilities(): WebGLCapabilitiesReport {
  if (cachedReport) return cachedReport;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { supported: false, isSoftwareGl: true, isLowEnd: true };
  }

  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedReport = { supported: false, isSoftwareGl: true, isLowEnd: true };
      return cachedReport;
    }

    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();

    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
    const isLowEnd = isSoftwareGl || cores <= 2 || window.innerWidth < 640;

    cachedReport = {
      supported: true,
      isSoftwareGl,
      isLowEnd,
    };
    return cachedReport;
  } catch {
    cachedReport = { supported: false, isSoftwareGl: true, isLowEnd: true };
    return cachedReport;
  }
}

export function createSoftwareAfterDraw(renderer: THREE.WebGLRenderer) {
  let activeTimerId = 0;

  const schedule = (cb: () => void) => {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      activeTimerId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        activeTimerId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        activeTimerId = window.setTimeout(cb, 80);
      }
    };
    activeTimerId = window.setTimeout(poll, 5);
  };

  const cancel = () => {
    if (activeTimerId) {
      window.clearTimeout(activeTimerId);
      activeTimerId = 0;
    }
  };

  return { schedule, cancel };
}
