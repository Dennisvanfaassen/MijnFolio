"use strict";
const Designs = (() => {
  const collection = {
    signaal: {name:"Signaal",description:"Een felgekleurde band, smal portret en gespatieerde koppen.",palette:"limoen",side:"left",layout:"band",skill:"plain"},
    portret: {name:"Portret",description:"Een grote portretfoto rechts en zachte vlakken voor de profieltekst.",palette:"kobalt",side:"right",layout:"split",skill:"bars"},
    meridiaan: {name:"Meridiaan",description:"Een rond monogram, een open bovenkant en een tijdlijn met stippen.",palette:"oker",side:"left",layout:"timeline",skill:"plain"},
    maison: {name:"Maison",description:"Een warme zijbalk, ronde foto en een naam in klassieke schreefletters.",palette:"linnen",side:"left",layout:"name-first",skill:"plain"},
    raster: {name:"Raster",description:"Een donkere rechterkolom, grafische kleurvlakken en verticale sectietitels.",palette:"mandarijn",side:"right",layout:"poster",skill:"bars"},
    nocturne: {name:"Nocturne",description:"Een donkere linkerkolom met een groot portret en een rustige tekstkolom.",palette:"grafiet",side:"left",layout:"portrait-first",skill:"bars"}
  };
  // Each palette supplies semantic colors for paper, text, backgrounds and indicators.
  const palettes = {
    limoen:{name:"Limoen",accent:"#c6df33",ink:"#202921",strong:"#405419",paper:"#fffef9",tint:"#f0f3df",rail:"#293426",onRail:"#f8faee",onAccent:"#202819"},
    kobalt:{name:"Kobalt",accent:"#3354a7",ink:"#202b42",strong:"#29488e",paper:"#ffffff",tint:"#edf0f8",rail:"#23366a",onRail:"#f4f6ff",onAccent:"#ffffff"},
    oker:{name:"Oker",accent:"#f1bf4a",ink:"#302a20",strong:"#785418",paper:"#fffefa",tint:"#f8f1db",rail:"#493c27",onRail:"#fff9e9",onAccent:"#332a18"},
    linnen:{name:"Linnen",accent:"#a57a61",ink:"#302823",strong:"#704b39",paper:"#fffefc",tint:"#f1ebe4",rail:"#49382e",onRail:"#fff8ef",onAccent:"#17100a"},
    mandarijn:{name:"Mandarijn",accent:"#f07a22",ink:"#282521",strong:"#87400f",paper:"#fffdfa",tint:"#f4ebe1",rail:"#242321",onRail:"#fff9f0",onAccent:"#201b14"},
    grafiet:{name:"Grafiet",accent:"#40444f",ink:"#292c34",strong:"#383d49",paper:"#ffffff",tint:"#eef0f3",rail:"#30313a",onRail:"#f8f8fb",onAccent:"#ffffff"}
  };
  function scheme(d,key=d.template){
    const stored=d.schemes?.[key];
    if(Object.hasOwn(palettes,stored))return stored;
    return collection[key]?.palette||null;
  }
  function applyScheme(d,key,choice){
    if(!Object.hasOwn(palettes,choice))throw Error("Onbekend kleurenschema.");
    d.schemes={...d.schemes,[key]:choice};
  }
  function paint(node,p){
    for(const [role,value] of Object.entries(p))if(role!=="name")node.style.setProperty("--cv-"+role,value);
  }
  const isNew=key=>Object.hasOwn(collection,key);
  const sideFirst=key=>key==="profielblauw"||collection[key]?.side==="left";
  return {collection,palettes,scheme,applyScheme,paint,isNew,sideFirst};
})();
