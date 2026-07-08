/**
 * electron-builder afterPack hook
 * Enables ASAR integrity fuse for runtime source code protection
 */
const { flipFuses, FuseVersion, FuseV1Options } = require('@electron/fuses')
const path = require('path')

exports.default = async function afterPack(context) {
  const { appOutDir, packager } = context
  const { productFilename } = packager.appInfo

  const ext = {
    darwin: '.app',
    win32: '.exe',
    linux: ''
  }[process.platform]

  const electronBinary = path.join(appOutDir, `${productFilename}${ext}`)

  console.log('[afterPack] Enabling ASAR integrity for:', electronBinary)

  await flipFuses(electronBinary, {
    version: FuseVersion.V1,
    [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
    [FuseV1Options.OnlyLoadAppFromAsar]: true
  })

  console.log('[afterPack] ASAR integrity enabled successfully')
}
