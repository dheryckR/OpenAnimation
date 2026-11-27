export const sessionState = {
  activeProject: null,
  activeModule: 'storyboard',
};

export function setActiveModule(moduleId) {
  sessionState.activeModule = moduleId;
}
