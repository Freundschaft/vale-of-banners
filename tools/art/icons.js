// Draws the pictures of units and buildings from the models and saves them to assets/icons.
// Run again after changing a model: python tools/art/serve.py, open the game from it, wait until it is loaded, then in the console:
//   await import('/tools/art/icons.js').then(m => m.save())
export async function save() {
  const all = VALE.drawIcons(); let n = 0;
  for (const t in all) if (t !== 'hero') for (const id in all[t]) {   // the heroes have painted portraits (portraits.py)
    const im = new Image(); await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = all[t][id]; });   // decode() never ends in a tab in the background
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0);
    const b = await new Promise(ok => c.toBlob(ok, 'image/webp', 0.9));
    const r = await fetch(`/save?path=${encodeURIComponent(`icons/${t}/${id}.webp`)}`, {method: 'POST', body: b}); if (!r.ok) throw new Error(id + ' ' + r.status); n++;
  }
  return n;
}
