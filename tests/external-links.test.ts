import { describe, expect, it } from 'vitest';
import { generateExternalMarkdownLink, getExternalFilePath, normalizeUrl } from '../src/links';

describe('external file links', () => {
    it('formats external files as portable file URIs', () => {
        expect(generateExternalMarkdownLink('C:/Notes/Meeting.md'))
            .toBe('[Meeting](file:///C:/Notes/Meeting.md)');
        expect(generateExternalMarkdownLink('/Users/scott/Docs/Annual Report.pdf'))
            .toBe('[Annual Report.pdf](file:///Users/scott/Docs/Annual%20Report.pdf)');
        expect(generateExternalMarkdownLink('//server/share/docs/report.pdf'))
            .toBe('[report.pdf](file://server/share/docs/report.pdf)');
    });

    it('encodes Markdown-delimiter and URI-reserved filename characters', () => {
        expect(generateExternalMarkdownLink('C:/Notes/Plan [final]#1?.md'))
            .toBe('[Plan \\[final\\]#1?](file:///C:/Notes/Plan%20%5Bfinal%5D%231%3F.md)');
    });

    it('supports aliases, external folders, images, and location fragments', () => {
        expect(generateExternalMarkdownLink('C:/Projects/v1.0.release', true))
            .toBe('[v1.0.release](file:///C:/Projects/v1.0.release)');
        expect(generateExternalMarkdownLink('C:/Images/diagram.png'))
            .toBe('![diagram.png](file:///C:/Images/diagram.png)');
        expect(generateExternalMarkdownLink(
            'C:/Notes/Meeting.md',
            false,
            '#Next steps',
            'Plan',
        )).toBe('[Plan](file:///C:/Notes/Meeting.md#Next%20steps)');
    });

    it('gets the physical path from documented external-file and fallback shapes', () => {
        expect(getExternalFilePath({
            path: 'file-backed.md',
            getRealPath: () => 'C:/Other Vault/file-backed.md',
        } as never)).toBe('C:/Other Vault/file-backed.md');
        expect(getExternalFilePath({ path: 'Notes/local.md' } as never)).toBeNull();
        expect(getExternalFilePath({ path: 'file:C:/Other Vault/legacy.md' } as never))
            .toBe('C:/Other Vault/legacy.md');
    });
});

describe('web URL normalization', () => {
    it('adds HTTPS to www and multi-dot web hosts while leaving note names alone', () => {
        expect(normalizeUrl(' WWW.nytimes.com/path?q=1 ')).toBe('https://WWW.nytimes.com/path?q=1');
        expect(normalizeUrl('community.cloud.databricks.com')).toBe('https://community.cloud.databricks.com');
        expect(normalizeUrl('my.notes.md')).toBe('my.notes.md');
        expect(normalizeUrl('https://example.com')).toBe('https://example.com');
    });
});
