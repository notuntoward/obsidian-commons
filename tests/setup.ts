// Obsidian injects activeWindow/activeDocument as globals; tests stand them in.
(globalThis as any).activeDocument = globalThis.document;
(globalThis as any).activeWindow = globalThis.window;
