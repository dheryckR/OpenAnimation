/**
 * @typedef {Object} Project
 * @property {string} id
 * @property {string} name
 * @property {string} createdAt
 * @property {string} updatedAt
 */

export const createProject = (name) => ({
  id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
  name,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});
