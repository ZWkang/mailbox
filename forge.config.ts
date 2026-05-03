import fs from "node:fs/promises";
import path from "node:path";
import { FuseV1Options, FuseVersion } from "@electron/fuses";
import { MakerDeb } from "@electron-forge/maker-deb";
import { MakerRpm } from "@electron-forge/maker-rpm";
import { MakerSquirrel } from "@electron-forge/maker-squirrel";
import { MakerZIP } from "@electron-forge/maker-zip";
import { AutoUnpackNativesPlugin } from "@electron-forge/plugin-auto-unpack-natives";
import { FusesPlugin } from "@electron-forge/plugin-fuses";
import { VitePlugin } from "@electron-forge/plugin-vite";
import type { ForgeConfig } from "@electron-forge/shared-types";

const REQUIRED_EXTERNAL_NATIVE_PACKAGES = [["@node-rs", "jieba"]];

async function copyNodeModulePackage(
  buildPath: string,
  packagePath: string[]
): Promise<void> {
  const source = path.join(process.cwd(), "node_modules", ...packagePath);
  const target = path.join(buildPath, "node_modules", ...packagePath);

  try {
    await fs.access(source);
  } catch (error) {
    throw new Error(`Required packaged dependency is missing: ${source}`, {
      cause: error,
    });
  }

  await fs.rm(target, { force: true, recursive: true });
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.cp(source, target, { recursive: true });
}

async function copyNodeRsJiebaNativePackages(buildPath: string): Promise<void> {
  const sourceRoot = path.join(process.cwd(), "node_modules", "@node-rs");
  const entries = await fs.readdir(sourceRoot, { withFileTypes: true });
  const nativePackageNames = entries
    .filter((entry) => entry.isDirectory() && entry.name.startsWith("jieba-"))
    .map((entry) => entry.name);

  if (nativePackageNames.length === 0) {
    throw new Error(
      `Required @node-rs/jieba native package is missing under ${sourceRoot}`
    );
  }

  for (const packageName of nativePackageNames) {
    await copyNodeModulePackage(buildPath, ["@node-rs", packageName]);
  }
}

async function copyExternalNativeDependencies(
  buildPath: string
): Promise<void> {
  for (const packagePath of REQUIRED_EXTERNAL_NATIVE_PACKAGES) {
    await copyNodeModulePackage(buildPath, packagePath);
  }
  await copyNodeRsJiebaNativePackages(buildPath);
}

const config: ForgeConfig = {
  packagerConfig: {
    asar: true,
  },
  rebuildConfig: {},
  hooks: {
    packageAfterCopy: async (_forgeConfig, buildPath) => {
      await copyExternalNativeDependencies(buildPath);
    },
  },
  makers: [
    new MakerSquirrel({}),
    new MakerZIP({}, ["darwin"]),
    new MakerRpm({}),
    new MakerDeb({}),
  ],
  publishers: [
    {
      /*
       * Publish release on GitHub as draft.
       * Remember to manually publish it on GitHub website after verifying everything is correct.
       */
      name: "@electron-forge/publisher-github",
      config: {
        repository: {
          owner: "LuanRoger",
          name: "electron-shadcn",
        },
        draft: true,
        prerelease: false,
      },
    },
  ],
  plugins: [
    new VitePlugin({
      build: [
        {
          entry: "src/main.ts",
          config: "vite.main.config.mts",
          target: "main",
        },
        {
          entry: "src/preload.ts",
          config: "vite.preload.config.mts",
          target: "preload",
        },
      ],
      renderer: [
        {
          name: "main_window",
          config: "vite.renderer.config.mts",
        },
      ],
    }),
    new AutoUnpackNativesPlugin({}),

    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};

export default config;
