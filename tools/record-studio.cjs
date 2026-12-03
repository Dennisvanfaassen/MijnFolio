// Rebuild the public product images and film from the standalone Folio editor.
// Requires Node.js, Playwright and Google Chrome (WebCodecs H.264 support).
// Usage: node tools/record-studio.cjs --covers|--film|--details (without options: all).
const fs = require("node:fs");
const path = require("node:path");
let chromium;
try { ({chromium} = require("playwright")); }
catch { ({chromium} = require(path.resolve(path.dirname(process.execPath),"../node_modules/playwright"))); }
const output = path.join(__dirname, "../public/media");
const bundledEditor=path.join(__dirname,"../editor/dist/Folio-CV-Studio.html");
const file = process.env.FOLIO_SOURCE || (fs.existsSync(bundledEditor)?bundledEditor:path.join(__dirname,"../../cv-studio/dist/Folio-CV-Studio.html"));
const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms));
const width=1280,height=800,fps=24;

async function openStudio(browser,viewport) {
  const context=await browser.newContext({viewport,deviceScaleFactor:1});
  const source=fs.readFileSync(file);
  await context.route("https://folio.test/**",r=>r.fulfill({contentType:"text/html; charset=utf-8",body:source}));
  const page=await context.newPage();page.setDefaultTimeout(7500);
  await page.goto("https://folio.test/");await page.evaluate(()=>document.fonts.ready);
  return {context,page};
}

async function covers(browser){
  const {context,page}=await openStudio(browser,{width:1250,height:1350});
  const cdp=await context.newCDPSession(page);
  for(const key of ["maison","nocturne","meridiaan","signaal","portret","raster"]){
    const clip=await page.evaluate(async key=>{
      document.querySelector("#capture-paper")?.remove();
      const d=Gallery.example(key),sheet=Paper.render(d)[0];
      document.querySelector("#measure").replaceChildren();
      const holder=document.createElement("div");holder.id="capture-paper";
      holder.style.cssText="position:fixed;inset:0;z-index:2147483640;background:white;overflow:hidden";
      holder.append(sheet);document.body.append(holder);
      for(const img of sheet.querySelectorAll("img"))await img.decode();
      await new Promise(requestAnimationFrame);const r=sheet.getBoundingClientRect();
      return {x:r.x,y:r.y,width:r.width,height:r.height,scale:1.35};
    },key);
    const result=await cdp.send("Page.captureScreenshot",{format:"webp",quality:91,clip});
    fs.writeFileSync(path.join(output,key+".webp"),Buffer.from(result.data,"base64"));
    console.log("Rendered",key);
  }
  await context.close();
}

// Fast-start, constant-frame-rate MP4. Chrome provides length-prefixed H.264
// samples and their avcC decoder configuration using WebCodecs' AVC mode.
function makeMp4(packets,config,{width,height,fps}={width:1280,height:800,fps:24}){
  const zeros=n=>Buffer.alloc(n);
  const u32=(...values)=>{const b=zeros(4*values.length);values.forEach((v,i)=>b.writeUInt32BE(v,i*4));return b};
  const u16=(...values)=>{const b=zeros(2*values.length);values.forEach((v,i)=>b.writeUInt16BE(v,i*2));return b};
  const box=(type,...parts)=>Buffer.concat([u32(parts.reduce((s,p)=>s+p.length,8)),Buffer.from(type),...parts]);
  const full=(type,flags,...parts)=>box(type,u32(flags),...parts);
  const matrix=u32(65536,0,0,0,65536,0,0,0,1073741824);
  const payloads=packets.map(p=>Buffer.from(p.data,"base64"));
  const duration=packets.length,keys=packets.flatMap((p,i)=>p.key?[i+1]:[]);
  const fileType=box("ftyp",Buffer.from("isom"),u32(512),Buffer.from("isomiso2avc1mp41"));
  const video=box("avc1",zeros(6),u16(1),zeros(16),u16(width,height),u32(72<<16,72<<16,0),u16(1),zeros(32),u16(24,65535),box("avcC",Buffer.from(config,"base64")));
  function movie(offset){
    const samples=box("stbl",full("stsd",0,u32(1),video),full("stts",0,u32(1,duration,1)),full("stsc",0,u32(1,1,duration,1)),full("stsz",0,u32(0,duration),u32(...payloads.map(p=>p.length))),full("stco",0,u32(1,offset)),full("stss",0,u32(keys.length,...keys)));
    const info=box("minf",full("vmhd",1,zeros(8)),box("dinf",full("dref",0,u32(1),full("url ",1))),samples);
    const media=box("mdia",full("mdhd",0,u32(0,0,fps,duration),u16(21956,0)),full("hdlr",0,u32(0),Buffer.from("vide"),zeros(12),Buffer.from("Folio video\0")),info);
    const track=box("trak",full("tkhd",7,u32(0,0,1,0,duration),zeros(8),u16(0,0,0,0),matrix,u32(width*65536,height*65536)),media);
    return box("moov",full("mvhd",0,u32(0,0,fps,duration,65536),u16(256,0),zeros(8),matrix,zeros(24),u32(2)),track);
  }
  const metadata=movie(fileType.length+movie(0).length+8);
  return Buffer.concat([fileType,metadata,box("mdat",...payloads)]);
}

async function prepareEncoder(recording,width,height,fps,bitrate){
  await recording.evaluate(async({width,height,fps,bitrate})=>{
    const canvas=new OffscreenCanvas(width,height),ctx=canvas.getContext("2d",{alpha:false});
    const settings={codec:"avc1.42E020",width,height,framerate:fps,bitrate,latencyMode:"realtime",avc:{format:"avc"}};
    if(!(await VideoEncoder.isConfigSupported(settings)).supported)throw Error("Chrome cannot encode the requested H.264 profile.");
    const b64=bytes=>{let str="";for(let i=0;i<bytes.length;i+=16000)str+=String.fromCharCode(...bytes.subarray(i,i+16000));return btoa(str)};
    const state=window.encoding={ctx,canvas,i:0,packets:[],config:null,error:null};
    state.encoder=new VideoEncoder({output(chunk,metadata){const bytes=new Uint8Array(chunk.byteLength);chunk.copyTo(bytes);state.packets.push({data:b64(bytes),key:chunk.type==="key"});if(metadata.decoderConfig?.description)state.config=b64(new Uint8Array(metadata.decoderConfig.description))},error(e){state.error=e.message}});
    state.encoder.configure(settings);
  },{width,height,fps,bitrate});
}
async function finishEncoding(page,total,format){
  const result=await page.evaluate(async()=>{const s=encoding;await s.encoder.flush();s.encoder.close();return {packets:s.packets,config:s.config}});
  if(result.packets.length!==total||!result.config)throw Error("Film encoding incomplete");
  return makeMp4(result.packets,result.config,format);
}
async function encode(recording,frames,length){
  await prepareEncoder(recording,width,height,fps,5200000);
  // Hold real frames while the interface is idle. Encode in bounded batches.
  const total=Math.ceil(length*fps/1000);let pick=0,previous=-1;
  for(let i=0;i<total;){
    const batch=[];
    for(let n=0;n<12&&i<total;n++,i++){
      while(pick+1<frames.length&&frames[pick+1].time<=i*1000/fps)pick++;
      batch.push(pick===previous?null:frames[pick].data);previous=pick;
    }
    await recording.evaluate(async({batch,fps})=>{
      const s=window.encoding;
      for(const jpeg of batch){
        if(jpeg){
          const bytes=Uint8Array.from(atob(jpeg),c=>c.charCodeAt(0));
          const bmp=await createImageBitmap(new Blob([bytes],{type:"image/jpeg"}));
          s.ctx.drawImage(bmp,0,0,s.canvas.width,s.canvas.height);bmp.close();
        }
        const frame=new VideoFrame(s.canvas,{timestamp:Math.round(s.i*1e6/fps),duration:Math.round(1e6/fps)});
        s.encoder.encode(frame,{keyFrame:s.i%(fps*2)===0});frame.close();s.i++;
        if(s.encoder.encodeQueueSize>8)await new Promise(r=>s.encoder.addEventListener("dequeue",r,{once:true}));
        if(s.error)throw Error(s.error);
      }
    },{batch,fps});
  }
  return finishEncoding(recording,total,{width,height,fps});
}

// Two editorial cutdowns of the same captured interactions. Reframe the real
// footage around the controls and exclude the full film's caption margin.
async function details(browser){
  const {context,page}=await openStudio(browser,{width,height});
  const master=fs.readFileSync(path.join(output,"studio-demo.mp4"));
  await page.evaluate(async source=>{
    const v=document.createElement("video");window.masterVideo=v;v.muted=true;
    const bytes=Uint8Array.from(atob(source),c=>c.charCodeAt(0));
    v.src=URL.createObjectURL(new Blob([bytes],{type:"video/mp4"}));
    await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(Error(v.error.message))});
  },master.toString("base64"));
  const format={width:960,height:600,fps:20};
  const cuts=[
    {key:"ontwerp-detail",start:2.5,end:13.6,poster:4.7,crop:[72,10,1152,720]},
    {key:"regel-detail",start:14.5,end:22.3,poster:19.8,crop:[168,80,1008,630]}
  ];
  for(const cut of cuts){
    await prepareEncoder(page,format.width,format.height,format.fps,1100000);
    const total=Math.round((cut.end-cut.start)*format.fps);
    const poster=await page.evaluate(async({cut,format,total})=>{
      const s=encoding,v=masterVideo;
      async function draw(t){
        const seeked=new Promise((ok,no)=>{v.onseeked=ok;v.onerror=()=>no(Error(v.error.message))});
        v.currentTime=t;await seeked;s.ctx.drawImage(v,...cut.crop,0,0,format.width,format.height);
      }
      for(let i=0;i<total;i++){
        await draw(cut.start+i/format.fps);
        const frame=new VideoFrame(s.canvas,{timestamp:i*1e6/format.fps,duration:1e6/format.fps});
        s.encoder.encode(frame,{keyFrame:i%(format.fps*2)===0});frame.close();
        if(s.encoder.encodeQueueSize>8)await new Promise(r=>s.encoder.addEventListener("dequeue",r,{once:true}));
        if(s.error)throw Error(s.error);
      }
      await draw(cut.poster);
      const blob=await s.canvas.convertToBlob({type:"image/webp",quality:.93});
      return new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(",")[1]);f.readAsDataURL(blob)});
    },{cut,format,total});
    const mp4=await finishEncoding(page,total,format);
    fs.writeFileSync(path.join(output,cut.key+".mp4"),mp4);
    fs.writeFileSync(path.join(output,cut.key+".webp"),Buffer.from(poster,"base64"));
    console.log(cut.key,total/format.fps,"seconds,",mp4.length,"bytes");
  }
  await context.close();
}

async function film(browser){
  const {context,page}=await openStudio(browser,{width,height});const cdp=await context.newCDPSession(page);
  const email="demo@example.test",password="Folio fictieve opname 739";
  await page.evaluate(async({email,password})=>{const s=await FolioAccounts.register(email,password),d=Gallery.example("maison");d.title="Cv van Noor Vermeer";await s.repository.save(d);await s.repository.takeWelcome();s.repository.lock()},{email,password});
  await page.locator("#gate-email").fill(email);await page.locator("#gate-password").fill(password);
  await page.locator("#gate-submit").click();await page.locator(".doc-card").click();await page.locator("#workspace").waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await cdp.send("Page.captureScreenshot",{format:"webp",quality:90}).then(r=>fs.writeFileSync(path.join(output,"studio-poster.webp"),Buffer.from(r.data,"base64")));
  // A filming cursor and chapter captions are the only overlays. The UI, all
  // edits and the PDF page displayed below come directly from the actual app.
  await page.evaluate(()=>{
    const cursor=document.createElement("div"),caption=document.createElement("span");
    cursor.setAttribute("aria-hidden","true");caption.setAttribute("aria-hidden","true");
    cursor.style.cssText="position:fixed;z-index:2147483646;left:620px;top:380px;width:14px;height:20px;pointer-events:none;filter:drop-shadow(0 1px 2px #0008);transform:translate(-1px,-1px)";
    cursor.innerHTML='<svg viewBox="0 0 16 22" width="14" height="20"><path d="M1 1v18l4.8-4.1 3.3 6.1 3.1-1.6-3.1-5.8 6-.5z" fill="#22231f" stroke="#fff" stroke-width="1.45" stroke-linejoin="round"/></svg>';
    caption.style.cssText="position:fixed;z-index:2147483645;left:34px;bottom:24px;padding:11px 20px;border:1px solid #fff3;border-radius:22px;background:#242323ef;color:white;box-shadow:0 6px 21px #20202023;pointer-events:none;font:550 16px/1.2 'Segoe UI',sans-serif;letter-spacing:-.02em";
    function attach(){const root=document.querySelector("dialog[open]")||document.body;if(cursor.parentElement!==root)root.append(caption,cursor)}
    new MutationObserver(attach).observe(document.body,{attributes:true,subtree:true,attributeFilter:["open"]});attach();
    window.shotTitle=t=>{caption.textContent=t;caption.hidden=!t};
    window.hideCursor=()=>{cursor.hidden=true};
    document.addEventListener("pointermove",e=>{cursor.style.left=e.clientX+"px";cursor.style.top=e.clientY+"px"},{capture:true});
    document.addEventListener("pointerdown",()=>{cursor.animate([{transform:"scale(1)"},{transform:"scale(.76)"},{transform:"scale(1)"}],{duration:280})},{capture:true});
    window.shotTitle("Kies een ontwerp");
  });
  let x=620,y=380;
  async function point(loc,click=true){
    const target=loc.first();await target.scrollIntoViewIfNeeded();
    const r=await target.boundingBox();if(!r)throw Error("Unavailable control: "+loc);
    const endX=r.x+r.width*.5,endY=r.y+r.height*.5,startX=x,startY=y;
    for(let i=1;i<=16;i++){const t=i/16,k=t*t*(3-2*t);x=startX+(endX-startX)*k;y=startY+(endY-startY)*k;await page.mouse.move(x,y);await sleep(14)}
    await sleep(220);if(click)await target.click({delay:80});
  }
  const l=s=>page.locator(s),title=t=>page.evaluate(t=>window.shotTitle(t),t),frames=[];
  let start=0;
  cdp.on("Page.screencastFrame",e=>{frames.push({time:Date.now()-start,data:e.data});cdp.send("Page.screencastFrameAck",{sessionId:e.sessionId}).catch(()=>{})});
  start=Date.now();await cdp.send("Page.startScreencast",{format:"jpeg",quality:90,maxWidth:width,maxHeight:height,everyNthFrame:1});
  await sleep(1350);await point(l('.gallery-launch'));await l("#dialog[open]").waitFor();await sleep(1150);
  await point(l('label.cover-card:has(input[value="portret"])'));await sleep(1150);
  await point(l("#modal-foot button[type=submit]"));await l("#dialog").waitFor({state:"hidden"});await sleep(1400);
  await title("Geef je cv een eigen kleur");await point(l('[data-tab="design"]'));await sleep(850);
  await point(l('[data-action="scheme"][data-key="linnen"]'));await sleep(1250);
  await point(l('[data-action="scheme"][data-key="kobalt"]'));await sleep(1450);
  await title("Bewerk een baan op je cv");await point(l('[data-tab="content"]'));
  await point(l("#pages .entry-block[data-item-key]"),false);await sleep(450);
  await l("#pages .entry-block[data-item-key]").first().hover();
  await l('#pages .item-toolbar [data-action="edit-item"]').click({delay:70});await sleep(900);
  const job=l('[name="entry-title"]');await point(job);await job.press("ControlOrMeta+A");await job.pressSequentially("Senior productdesigner",{delay:70});
  await sleep(550);await point(l("#modal-foot button[type=submit]"));await l("#dialog").waitFor({state:"hidden"});await sleep(1100);
  await title("Bekijk het eindresultaat");await point(l('[data-action="focus-canvas"]'));await sleep(950);
  await point(l('.doc-actions [data-action="print"]'),false);await sleep(750);
  // Exercise the real print action. In headless Chrome show the actual print
  // page as a full-page cutaway instead of capturing system print UI.
  await page.evaluate(()=>{window.print=()=>{window.printWasCalled=true}});
  await page.mouse.click(x,y);await page.waitForFunction(()=>window.printWasCalled);
  await page.evaluate(()=>{
    const paper=document.querySelector("#print-pages .sheet").cloneNode(true);
    const scene=document.createElement("div");scene.style.cssText="position:fixed;inset:0;overflow:hidden;background:radial-gradient(ellipse at 32% 24%,#f2eee7,#e3e7e5 70%,#d1d8d9);z-index:2147483640;display:grid;place-items:center";
    const frame=document.createElement("div");frame.style.cssText="width:510px;height:722px;position:relative;box-shadow:0 8px 26px #252a3325,0 1px 6px #252a3325;background:white";
    paper.style.transform="scale(.6425)";paper.style.transformOrigin="0 0";frame.append(paper);scene.append(frame);document.body.append(scene);
    scene.animate([{opacity:0},{opacity:1}],{duration:440,fill:"forwards"});
    window.hideCursor();window.shotTitle("Klaar voor PDF");
  });
  await sleep(2900);const length=Date.now()-start;await cdp.send("Page.stopScreencast");
  console.log("Captured",frames.length,"real screen frames over",(length/1000).toFixed(2),"s");
  if(length<25000||length>45000||frames.length<50)throw Error("Unexpected film length or capture count");
  const {context:encContext,page:recording}=await openStudio(browser,{width,height});
  const bytes=await encode(recording,frames,length);
  fs.writeFileSync(path.join(output,"studio-demo.mp4"),bytes);
  await encContext.close();await context.close();console.log("Wrote film",bytes.length,"bytes");
}

(async()=>{
  fs.mkdirSync(output,{recursive:true});
  const browser=await chromium.launch({channel:process.env.FOLIO_BROWSER||"chrome",headless:true,timeout:16000});
  try{
    const selected=process.argv.slice(2);
    if(!selected.length||selected.includes("--covers"))await covers(browser);
    if(!selected.length||selected.includes("--film"))await film(browser);
    if(!selected.length||selected.includes("--details"))await details(browser);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
