import { uid } from '../../shared/lib/id.js';

export function createFrame(index = 0) {
  return { id: uid('frame'), index, imageData: null, hold: 1 };
}

export function createLayer(name = 'Layer 1', kind = 'drawing') {
  return {
    id: uid('layer'),
    name,
    kind,
    visible: true,
    locked: false,
    frames: [createFrame(0)],
  };
}

export function createInitialAnimation() {
  const layer = createLayer('Ink', 'drawing');
  return {
    fps: 12,
    width: 1280,
    height: 720,
    currentFrame: 0,
    layers: [createLayer('Sketch', 'drawing'), layer],
    activeLayerId: layer.id,
  };
}
