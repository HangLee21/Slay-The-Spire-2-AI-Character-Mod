// Pack byte-for-byte copies of the artwork so the book can be sent as one file.
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const web = path.join(root, "web");
function read(file, encoding = "utf8") { return fs.readFileSync(path.resolve(web, file), encoding); }
const html = read("index.html")
  .replace('<link rel="stylesheet" href="story.css">', () => "<style>\n" + read("story.css") + "\n</style>")
  .replace(/<script src="([\w.]+)"><\/script>/g, (_, name) => "<script>\n" + read(name) + "\n</script>")
  .replace(/src="(\.\.\/(?:art|reference)\/[^"]+\.png)"/g, (_, name) =>
    'src="data:image/png;base64,' + read(name, "base64") + '"');
if ((html.match(/src="data:image\/png/g) || []).length !== 8 || html.includes('<script src=')) {
  throw new Error("Incomplete bundle");
}
const file = path.join(root, "小寻-井底有人吗.html");
if (process.argv.includes("--check")) {
  if (fs.readFileSync(file,"utf8") !== html) throw new Error("Run node tools/book.cjs to update the book.");
  console.log("All eight images and all scripts match.");
} else {
  fs.writeFileSync(file, html);
  console.log(file);
}
