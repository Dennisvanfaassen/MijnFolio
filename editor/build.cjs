// Optional developer build. The generated HTML also runs directly from disk.
const fs = require("node:fs");
const path = require("node:path");
const directory = __dirname;
const read = name => fs.readFileSync(path.join(directory, name), "utf8");
const bundled = read("index.html")
  .replace(/<link rel="stylesheet" href="([a-z]+\.css)">/g, (_,file) => {
    const css=read(file).replace('url("landschap.webp")',()=> 'url("data:image/webp;base64,'+fs.readFileSync(path.join(directory,"landschap.webp")).toString("base64")+'")');
    return "<style>\n"+css+"\n</style>";
  })
  .replace(/<script src="([a-z]+\.js)"><\/script>/g, (_, file) => "<script>\n" + read(file) + "\n</script>");
const output = path.join(directory, "dist");
fs.mkdirSync(output, { recursive: true });
fs.writeFileSync(path.join(output, "Folio-CV-Studio.html"), bundled);
