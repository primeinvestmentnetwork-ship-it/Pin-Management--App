import { mkdir, copyFile } from "node:fs/promises";

await mkdir("www", { recursive: true });
for (const file of ["index.html", "app.js"]) {
  await copyFile(file, `www/${file}`);
}
console.log("PIN web app copied into www/ for Android packaging.");
