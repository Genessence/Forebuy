// Bundles everything (code, styles, fonts, logo, data) into one offline file: ../Forebuy-Paper.html
import { build } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path';
const H = import.meta.dirname; process.chdir(H);
const b = await build({ entryPoints: ['src/main.jsx'], bundle: true, minify: true, write: false, outdir: 'out', format: 'iife', target: 'chrome110', jsx: 'automatic', loader: { '.png': 'dataurl', '.woff2': 'dataurl' }, define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'warning' });
const js = b.outputFiles.find(f => f.path.endsWith('.js')).text.replace(/<\/script/gi, '<\\/script'), css = b.outputFiles.find(f => f.path.endsWith('.css')).text;
const icon = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#2F5570"/><path d="M8 8h16v5H8z" fill="#fff"/><path d="M8 15h11v4H8z" fill="#F3BC7C"/><path d="M8 21h6v4H8z" fill="#F2D5C4"/></svg>');
const out = path.join(H, '..', 'Forebuy-Paper.html');
fs.writeFileSync(out, `<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Forebuy</title><link rel="icon" href="${icon}"><style>${css}</style></head><body><div id="root"></div><script>${fs.readFileSync('src/rescue.js', 'utf8')}</script><script>${js}</script></body></html>`);
fs.copyFileSync(out, path.join(H, 'Forebuy-Paper.html')); // the copy kept in the repository
fs.mkdirSync('public', { recursive: true }); fs.copyFileSync(out, 'public/index.html'); // what Vercel serves
console.log(out, (fs.statSync(out).size / 1024 | 0) + ' KB');
