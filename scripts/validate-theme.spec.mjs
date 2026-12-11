//-----------------------------------------------------------------------
// <copyright company="Microsoft Corporation">
//        Copyright (c) Microsoft Corporation.  All rights reserved.
//        Licensed under the MIT license. See LICENSE file in the project root for full license information.
// </copyright>
//-----------------------------------------------------------------------

// @vitest-environment node

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { validateTheme } from './validate-theme.mjs';

describe('theme token validation', () => {
    it('accepts the shipped palette, Tailwind resets, and derived component colors', () => {
        const path = fileURLToPath(new URL('../src/global.css', import.meta.url));
        expect(validateTheme(readFileSync(path, 'utf8'), path)).toEqual([]);
        expect(validateTheme(`@theme {
            --color-*: initial;
            --color-story: color-mix(in srgb, var(--color-brand) 30%, transparent);
            --color-story-shade: color-mix(in srgb, currentColor 30%, transparent);
        }
        .dark { .story { --color-story: var(--color-brand); } }`)).toEqual([]);
    });

    it('reports each fixed color, including nested literals and scoped palette overrides', () => {
        const diagnostics = validateTheme(`@theme {
            --color-hero: #162d32;
            --color-story: var(--color-brand, red);
            --color-gradient: linear-gradient(var(--color-brand), rgb(0 0 0 / 50%));
        }
        .dark { .chart { --color-data-1: #654321; } }
        @theme { --color-data-11: #abcdef; }`);
        expect(diagnostics).toEqual([
            '#162d32', 'red', 'rgb(', '#654321', '#abcdef',
        ].map((color) => expect.stringContaining(`fixed color ${color}`)));
        expect(diagnostics[0]).toMatch(/^src\/global\.css:2:13: --color-hero:/);
    });

    it('requires a reason and limits fixed-color exemptions to the annotated declaration', () => {
        const diagnostics = validateTheme(`@theme {
            /* theme-color-fixed: Preserve the actual color represented by this swatch. */
            --color-swatch-red: #ff0000;
            --color-story: #f2ad83;
            /* theme-color-fixed: */
            --color-highlight: #d3ec9f;
        }`);
        expect(diagnostics).toHaveLength(2);
        expect(diagnostics[0]).toContain('--color-story: fixed color');
        expect(diagnostics[1]).toContain('requires a nonempty reason');
    });

    it('reports CSS parse errors and empty themes as failures', () => {
        expect(validateTheme('@theme { --color-story var(--color-brand); }')).toEqual([
            expect.stringMatching(/^src\/global\.css:1:\d+:/),
        ]);
        expect(validateTheme('').join('\n')).toContain('No color token declarations');
    });

    it('runs standalone against global.css and returns failure for fixed colors', () => {
        const directory = mkdtempSync(join(tmpdir(), 'theme-validator-'));
        const script = fileURLToPath(new URL('./validate-theme.mjs', import.meta.url));
        const path = join(directory, 'src', 'global.css');
        const run = () => spawnSync(process.execPath, [script], { cwd: directory, encoding: 'utf8' });
        try {
            mkdirSync(join(directory, 'src'));
            writeFileSync(path, '@theme { --color-story: #123456; }');
            const invalid = run();
            expect(invalid.status).toBe(1);
            expect(invalid.stderr).toContain(`${path}:1:`);
            expect(invalid.stderr).toContain('--color-story: fixed color #123456');
            writeFileSync(path, '@theme { --color-brand: #123456; --color-story: var(--color-brand); }');
            expect(run().status).toBe(0);
        } finally {
            rmSync(directory, { recursive: true, force: true });
        }
    });
});
