/**
 * electron-builder afterPack hook
 * 使用 @electron/fuses 翻转 Electron Fuse，启用 ASAR 完整性校验
 *
 * 要求：Electron 16+ (macOS) / 30+ (Windows)
 */
import { flipFuses, FuseVersion, FuseV1Options } from '@electron/fuses';
import { resolve } from 'path';
import { platform } from 'os';

/**
 * @param {import('electron-builder').AfterPackContext} context
 */
export default async function afterPack(context) {
  const { electronPlatformName, appOutDir, packager } = context;

  // 根据平台确定 Electron 可执行文件名
  const electronBinaryName =
    electronPlatformName === 'win32'
      ? `${packager.appInfo.productFilename}.exe`
      : electronPlatformName === 'darwin'
        ? `${packager.appInfo.productFilename}.app/Contents/MacOS/${packager.appInfo.productFilename}`
        : packager.appInfo.productFilename;

  const electronBinary = resolve(appOutDir, electronBinaryName);

  console.log('[afterPack] Flipping fuses for:', electronBinary);

  try {
    await flipFuses(electronBinary, {
      version: FuseVersion.V1,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    });
    console.log('[afterPack] Fuses flipped successfully');
  } catch (err) {
    // 跨平台构建时（如 macOS 上交叉编译 Windows），fuse 翻转可能失败
    // 这是预期行为，不应阻塞构建
    if (platform() !== electronPlatformName && electronPlatformName !== 'mas') {
      console.warn('[afterPack] Skipping fuse flip (cross-platform build):', err.message);
      return;
    }
    throw err;
  }
}
