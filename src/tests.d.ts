// The one thing of Node the tests use: reading a file from disk.
declare module "node:fs" {
  export function readFileSync(path: string): Uint8Array<ArrayBuffer>;
}
