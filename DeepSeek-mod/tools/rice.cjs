const fs = require("node:fs");
const path = require("node:path");
const dir = path.resolve(__dirname, "..");
const input = fs.readFileSync(path.join(dir,"web","rice.html"),"utf8");
const image = fs.readFileSync(path.join(dir,"art","一费去哪了.png"),"base64");
const html = input.replace("../art/一费去哪了.png", () => "data:image/png;base64,"+image);
if (!html.includes("data:image/png;base64,") || html.includes("../art/")) throw Error("Missing illustration");
const target = path.join(dir, "大肥鱼-我第三费呢.html");
if (process.argv.includes("--check")) {
  if (fs.readFileSync(target,"utf8") !== html) throw Error("Run node tools/rice.cjs again.");
  console.log("OK. Script and illustration match.");
} else {
  fs.writeFileSync(target,html);
  console.log(target);
}
