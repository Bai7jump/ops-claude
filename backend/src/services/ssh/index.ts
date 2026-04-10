export * from './connection';
export * from './inventory';
export * from './session';

import { SessionManager } from './session';
import { serverInventory } from './inventory';

export const sshSessionManager = new SessionManager(serverInventory);
