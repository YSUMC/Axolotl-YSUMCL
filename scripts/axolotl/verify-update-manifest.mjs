import fs from 'node:fs'

const [manifestPath, tag, source = 'github'] = process.argv.slice(2)
const expectedVersion = tag?.replace(/^v/, '')

if (!manifestPath || !expectedVersion || !['github', 'cnb'].includes(source)) {
	throw new Error('Usage: node verify-update-manifest.mjs <latest.json> <version-tag> [github|cnb]')
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))

if (manifest.version !== expectedVersion) {
	throw new Error(`Manifest version ${manifest.version} does not match ${expectedVersion}`)
}

const requiredPlatforms = ['darwin-aarch64', 'darwin-x86_64', 'linux-x86_64', 'windows-x86_64']
const githubRepository = process.env.GITHUB_REPOSITORY || 'YSUMC/Axolotl-YSUMCL'
const cnbRepository = process.env.CNB_REPO_SLUG || 'axlmc/Axolotl'
const downloadBase =
	source === 'github'
		? `https://github.com/${githubRepository}/releases/download/${encodeURIComponent(tag)}/`
		: `https://cnb.cool/${cnbRepository}/-/releases/download/${encodeURIComponent(tag)}/`
const expected = new URL(downloadBase)

for (const platform of requiredPlatforms) {
	const update = manifest.platforms?.[platform]

	if (!update || typeof update.signature !== 'string' || update.signature.trim().length < 32) {
		throw new Error(`Missing signed update for ${platform}`)
	}

	const url = new URL(update.url)
	const lastSlash = url.pathname.lastIndexOf('/')
	const directory = url.pathname.slice(0, lastSlash + 1)
	if (
		url.origin !== expected.origin ||
		directory.toLowerCase() !== expected.pathname.toLowerCase() ||
		lastSlash === url.pathname.length - 1
	) {
		throw new Error(`Unexpected ${source} update URL for ${platform}: ${update.url}`)
	}
}

console.log(`Verified signed ${source} updater manifest for ${expectedVersion}`)
