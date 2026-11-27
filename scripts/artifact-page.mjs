// Transforme dist-artifact/index.html en page « contenu seul » pour la publication en ligne.
import { readFileSync, writeFileSync } from 'node:fs'
const html = readFileSync('dist-artifact/index.html', 'utf8')
const head = html.slice(html.indexOf('<head>') + 6, html.indexOf('</head>'))
const body = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>'))
const keep = [...head.matchAll(/<title>[\s\S]*?<\/title>|<script(?![^>]*src=)[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g)].map((m) => m[0])
const out = ['<meta name="claude:viewport-fit-sides" content="cover">', '<meta name="theme-color" content="#0b0f17">', ...keep, body.trim()].join('\n')
writeFileSync(process.argv[2], out)
console.log('ok', out.length)
