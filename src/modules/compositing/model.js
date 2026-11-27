export function createInitialCompositing() {
  return {
    camera: { zoom: 1, panX: 0, panY: 0, rotation: 0 },
    effects: [
      { id: 'fx-blur', name: 'Blur', enabled: false, value: 0 },
      { id: 'fx-bright', name: 'Brightness', enabled: true, value: 100 },
      { id: 'fx-contrast', name: 'Contrast', enabled: true, value: 100 },
    ],
  };
}
