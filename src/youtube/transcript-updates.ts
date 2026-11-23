import type { App, EventRef, TFile } from 'obsidian';

const TRANSCRIPT_UPDATE_APPROVAL = 'commons:transcript-update-approval';
type ApproveUpdate = (file: TFile, content: string, allowFrontmatter: boolean) => () => void;

interface ApprovalRequest {
    file: TFile;
    content: string;
    allowFrontmatter: boolean;
    revocations: Array<() => void>;
}

declare module 'obsidian' {
    interface Workspace {
        on(name: 'commons:transcript-update-approval', callback: (request: ApprovalRequest) => void, ctx?: unknown): EventRef;
        on(name: 'commons:transcript-note-opened', callback: (file: TFile) => void, ctx?: unknown): EventRef;
    }
}

/** Offer an exact update to optional transcript protectors in separately bundled plugins. */
export function approveTranscriptUpdate(
    app: App,
    file: TFile,
    content: string,
    allowFrontmatter = false,
): () => void {
    const request: ApprovalRequest = { file, content, allowFrontmatter, revocations: [] };
    app.workspace.trigger(TRANSCRIPT_UPDATE_APPROVAL, request);
    return () => {
        for (const revoke of request.revocations.splice(0)) revoke();
    };
}

/** Register through Plugin.registerEvent so unloading removes the approval receiver. */
export function onTranscriptUpdateApproval(app: App, approve: ApproveUpdate): EventRef {
    return app.workspace.on(TRANSCRIPT_UPDATE_APPROVAL, (request: ApprovalRequest) => {
        request.revocations.push(approve(request.file, request.content, request.allowFrontmatter));
    });
}

const TRANSCRIPT_NOTE_OPENED = 'commons:transcript-note-opened';

/** An external note creator opened a note, possibly reusing its already active tab. */
export function notifyTranscriptNoteOpened(app: App, file: TFile): void {
    app.workspace.trigger(TRANSCRIPT_NOTE_OPENED, file);
}

export function onTranscriptNoteOpened(app: App, opened: (file: TFile) => void): EventRef {
    return app.workspace.on(TRANSCRIPT_NOTE_OPENED, opened);
}
