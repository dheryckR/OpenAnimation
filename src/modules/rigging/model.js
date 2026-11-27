import { uid } from '../../shared/lib/id.js';

export function createBone(name, parentId = null, x = 0.5, y = 0.5, length = 0.1, group = 'body') {
  return { id: uid('bone'), name, parentId, x, y, length, rotation: 0, group };
}

export function createInitialRig() {
  const root = createBone('Root', null, 0.5, 0.95, 0.1, 'core');
  const hips = createBone('Hips', root.id, 0.5, 0.62, 0.12, 'core');
  const spine = createBone('Spine', hips.id, 0.5, 0.5, 0.12, 'core');
  const chest = createBone('Chest', spine.id, 0.5, 0.38, 0.12, 'core');
  return { bones: [root, hips, spine, chest], selectedBoneId: chest.id, generated: null, turnarounds: [] };
}
