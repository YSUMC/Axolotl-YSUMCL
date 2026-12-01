import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import { root } from './desktop-build-utils.mjs'

const tag = 'v1.2.3'
const repo = 'YSUMC/Axolotl-YSUMCL'
const macUpdate = 'YSUMC.Launcher_universal.app.tar.gz'
const linuxUpdate = 'YSUMC.Launcher_1.2.3_amd64.AppImage.tar.gz'
const windowsUpdate = 'YSUMC.Launcher_1.2.3_x64-setup.nsis.zip'
const signature = 'test-signature-for-release-manifest-verification'

function fixture(t) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ysumcl-native-packages-'))
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
    return dir
}

function run(script, ...args) {
    const result = spawnSync(process.execPath, [`scripts/axolotl/${script}.mjs`, ...args], {
        cwd: root,
        env: { ...process.env, GITHUB_REPOSITORY: repo },
        encoding: 'utf8',
    })
    if (result.error) throw result.error
    if (result.status !== 0) throw new Error(result.stderr)
}

test('draft assets are published at stable tag URLs for the four supported updater targets', (t) => {
    const dir = fixture(t)
    const release = path.join(dir, 'release.json')
    const latest = path.join(dir, 'latest.json')
    const assets = [macUpdate, linuxUpdate, windowsUpdate].map((name) => ({
        name,
        browser_download_url: `https://github.com/${repo}/releases/download/untagged-123/${name}`,
    }))
    for (const { name } of assets) fs.writeFileSync(path.join(dir, `${name}.sig`), signature)
    fs.writeFileSync(release, JSON.stringify({ draft: true, tag_name: tag, assets }))
    run('create-update-manifest', release, dir, tag, latest)
    run('verify-update-manifest', latest, tag)
    const manifest = JSON.parse(fs.readFileSync(latest, 'utf8'))
    const platforms = manifest.platforms
    assert.deepEqual(Object.keys(platforms).sort(), [
        'darwin-aarch64', 'darwin-x86_64', 'linux-x86_64', 'windows-x86_64',
    ])
    assert.deepEqual(platforms['darwin-aarch64'], platforms['darwin-x86_64'])
    assert.equal(platforms['darwin-aarch64'].url, `https://github.com/${repo}/releases/download/${tag}/${macUpdate}`)
    platforms['linux-x86_64'].url = assets[1].browser_download_url
    fs.writeFileSync(latest, JSON.stringify(manifest))
    assert.throws(() => run('verify-update-manifest', latest, tag), /Unexpected github update URL/)
    fs.rmSync(path.join(dir, `${linuxUpdate}.sig`))
    assert.throws(() => run('create-update-manifest', release, dir, tag, latest), /Missing updater signature/)
})

test('preview installers can be staged without a key and release archives require their signatures', (t) => {
    const dir = fixture(t)
    const bundle = path.join(dir, 'bundle')
    const mac = path.join(bundle, 'macos')
    const out = path.join(dir, 'installers')
    fs.mkdirSync(mac, { recursive: true })
    const dmg = 'YSUMC Launcher_1.2.3_universal.dmg'
    fs.writeFileSync(path.join(mac, dmg), 'disk image')
    const stage = (platform, ...options) =>
        run('stage-release-assets', '--input', bundle, '--output', out, '--platform', platform, ...options)
    stage('macos', '--installers-only')
    assert.deepEqual(fs.readdirSync(out), [dmg.replaceAll(' ', '.')])
    assert.throws(() => stage('macos'), /Expected exactly one .app.tar.gz/)
    const archive = path.join(mac, 'YSUMC Launcher.app.tar.gz')
    fs.writeFileSync(archive, 'universal update')
    assert.throws(() => stage('macos'), /Missing updater signature/)
    fs.writeFileSync(`${archive}.sig`, signature)
    stage('macos')
    assert.equal(fs.readFileSync(path.join(out, `${macUpdate}.sig`), 'utf8'), signature)

    for (const [format, suffix] of [['deb', '.deb'], ['rpm', '.rpm'], ['appimage', '.AppImage']]) {
        const dir = path.join(bundle, format)
        fs.mkdirSync(dir)
        fs.writeFileSync(path.join(dir, `YSUMC Launcher${suffix}`), 'linux installer')
    }
    stage('linux', '--installers-only')
    assert.throws(() => stage('linux'), /Expected exactly one .AppImage.tar.gz/)
    const appImageUpdate = path.join(bundle, 'appimage', linuxUpdate)
    fs.writeFileSync(appImageUpdate, 'linux update')
    fs.writeFileSync(`${appImageUpdate}.sig`, signature)
    stage('linux')
    assert.equal(fs.readFileSync(path.join(out, `${linuxUpdate}.sig`), 'utf8'), signature)
})
