// Only the former, account-free workspace is read. Account databases are separate.
(() => {
  const section = document.getElementById('previous-papers');
  if (!section || !window.indexedDB) return;
  const request = indexedDB.open('mijnfolio-pages-demo-v1');
  request.onupgradeneeded = () => request.transaction.abort();
  request.onsuccess = () => {
    const db = request.result;
    db.onversionchange = () => db.close();
    if (!db.objectStoreNames.contains('papers')) { db.close(); return; }
    const count = db.transaction('papers').objectStore('papers').count();
    count.onsuccess = () => {
      if (!count.result) { db.close(); return; }
      section.hidden = false;
      section.addEventListener('toggle', function list() {
        if (!section.open) return;
        section.removeEventListener('toggle', list);
        const query = db.transaction('papers').objectStore('papers').getAll();
        const out = document.getElementById('previous-downloads');
        query.onerror = () => { out.textContent = 'Open de pagina opnieuw om je eerdere cv’s te laden.'; db.close(); };
        query.onsuccess = () => {
          db.close();
          for (const doc of query.result) {
            const row = document.createElement('p');
            const link = document.createElement('button');
            link.type = 'button';
            link.className = 'text-link';
            link.textContent = (doc.title || 'Mijn cv') + ' downloaden';
            link.onclick = () => {
              const {id, rev, updated, ...data} = doc;
              const blob = new Blob([JSON.stringify({format:'folio-cv',version:1,document:data})], {type:'application/json'});
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = (doc.title || 'Mijn-cv').replace(/[<>:"/\\|?*\x00-\x1f]/g, '-') + '.folio.json';
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 2000);
            };
            row.append(link);out.append(row);
          }
        };
      });
    };
  };
})();
