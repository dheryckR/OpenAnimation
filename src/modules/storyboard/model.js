import { uid } from '../../shared/lib/id.js';

export function createPanel(index = 1) {
  return {
    id: uid('panel'),
    name: `Panel ${index}`,
    duration: 12, // frames
    notes: '',
    imageData: null,
  };
}

export function createScene(index = 1) {
  const panel = createPanel(1);
  return {
    id: uid('scene'),
    name: `Scene ${index}`,
    panels: [panel],
    activePanelId: panel.id,
  };
}

export function createInitialStoryboard() {
  const scene = createScene(1);
  return {
    scenes: [scene],
    activeSceneId: scene.id,
  };
}
