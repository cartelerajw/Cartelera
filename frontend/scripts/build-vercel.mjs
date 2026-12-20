import { copyFile, mkdir } from "node:fs/promises";

// Vercel serves this entry point when the administrative panel is opened directly.
await mkdir("dist/panel", { recursive: true });
await copyFile("dist/index.html", "dist/panel/index.html");
