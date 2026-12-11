//-----------------------------------------------------------------------
// <copyright company="Microsoft Corporation">
//        Copyright (c) Microsoft Corporation.  All rights reserved.
//        Licensed under the MIT license. See LICENSE file in the project root for full license information.
// </copyright>
//-----------------------------------------------------------------------

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { find, generate, lexer, parse } from 'css-tree';
import { parse as parseCss } from 'postcss';

const paletteRoots = new Set([
    'brand', 'brand-foreground', 'hover', 'emphasis-foreground',
    'background', 'foreground', 'card', 'on-brand', 'muted', 'muted-foreground',
    'accent', 'destructive', 'destructive-foreground', 'success',
    'success-foreground', 'border', 'ring',
    ...Array.from({ length: 10 }, (_, index) => `data-${index + 1}`),
].map((name) => `--color-${name}`));

export function validateTheme(css, path = 'src/global.css') {
    const diagnostics = [];
    let stylesheet;
    try {
        stylesheet = parseCss(css, { from: path });
    } catch (error) {
        return [`${path}:${error.line}:${error.column}: ${error.reason}`];
    }

    let declarationCount = 0;
    stylesheet.walkDecls(/^--color-/, (node) => {
        declarationCount += 1;
        try {
            const comment = node.prev();
            const annotation = comment?.type === 'comment' && comment.text.trim().startsWith('theme-color-fixed:')
                ? comment.text.trim().slice('theme-color-fixed:'.length).trim() : undefined;
            const rules = [];
            for (let parent = node.parent; parent; parent = parent.parent) {
                if (parent.type === 'rule') rules.push(parent.selector);
            }
            const globalScope = rules.length > 0
                ? rules.every((rule) => rule.split(',').every((selector) =>
                    /^(?::root|html|\.dark|:root\.dark|html\.dark)$/.test(selector.trim())))
                : node.parent.type === 'atrule' && node.parent.name === 'theme';
            if (annotation === '') throw new Error('theme-color-fixed requires a nonempty reason');
            if (annotation || (paletteRoots.has(node.prop) && globalScope)) return;
            const value = parse(node.value, {
                context: 'value', parseCustomProperty: true,
                onParseError: (error) => { throw error; },
            });
            const literal = find(value, (node) =>
                node.type === 'Hash'
                || (node.type === 'Identifier' && lexer.matchType('named-color', node).matched)
                || (node.type === 'Function' && lexer.matchType('color', node).matched
                    && !find(node, (child) => child.type === 'Identifier'
                        && child.name.toLowerCase() === 'currentcolor')));
            if (literal) throw new Error(`fixed color ${generate(literal)}`);
        } catch (error) {
            const { line, column } = node.source.start;
            diagnostics.push(`${path}:${line}:${column}: ${node.prop}: ${error.message}. `
                + 'Derive decorative colors from existing semantic tokens with var()/color-mix(); '
                + 'colors with fixed semantic meaning require a preceding /* theme-color-fixed: reason */.');
        }
    });
    if (declarationCount === 0) diagnostics.push(`No color token declarations found. Check ${path}.`);
    return diagnostics;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    try {
        const path = resolve('src', 'global.css');
        const diagnostics = validateTheme(readFileSync(path, 'utf8'), path);
        if (diagnostics.length > 0) {
            console.error(diagnostics.join('\n'));
            process.exitCode = 1;
        } else {
            console.log('Theme token validation passed.');
        }
    } catch (error) {
        console.error(`Theme token validation failed: ${error.message}`);
        process.exitCode = 1;
    }
}
