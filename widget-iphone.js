// Radar maison, widget iPhone pour l'app gratuite Scriptable.
// Montre la meilleure maison du dernier passage. Un appui ouvre sa fiche.
const SITE = "https://mehdilab123.github.io/radar-maison/";
const d = await new Request(SITE + "maisons.json").loadJSON();
const libres = d.maisons.filter(m => !m.type && (!m.dispo || m.dispo === "AVAILABLE") && m.tier !== "N" && m.photos && m.photos.length);
const jour = libres.filter(m => m.vu === d.mail);
const m = (jour.length ? jour : libres).sort((a, b) => b.score - a.score)[0];

const w = new ListWidget();
w.refreshAfterDate = new Date(Date.now() + 2 * 3600e3);
w.setPadding(12, 14, 12, 14);
w.backgroundColor = new Color("#14203f");
if (!m) {
  const t = w.addText("Aucune maison disponible");
  t.textColor = Color.white();
  w.url = SITE;
} else {
  w.url = SITE + "#" + m.id;
  try { w.backgroundImage = voile(await new Request(m.photos[0]).loadImage()); } catch (e) {}
  const p = w.addStack();
  p.backgroundColor = new Color("#2046b4");
  p.cornerRadius = 7;
  p.borderColor = Color.white();
  p.borderWidth = 2;
  p.setPadding(4, 8, 4, 8);
  const n = p.addText(String(m.score));
  n.font = Font.heavySystemFont(18);
  n.textColor = Color.white();
  w.addSpacer();
  ligne(m.ville, Font.boldSystemFont(16));
  ligne(String(m.prix).replace(/\B(?=(\d{3})+$)/g, "\u00a0") + "\u00a0€", Font.semiboldSystemFont(14));
}
if (config.runsInWidget) Script.setWidget(w); else await w.presentSmall();
Script.complete();

function ligne(t, f) {
  const x = w.addText(t);
  x.font = f;
  x.textColor = Color.white();
  x.lineLimit = 1;
  x.minimumScaleFactor = 0.7;
}
// Assombrit la photo pour que le texte reste lisible.
function voile(img) {
  const c = new DrawContext();
  c.size = img.size;
  c.respectScreenScale = false;
  const r = new Rect(0, 0, img.size.width, img.size.height);
  c.drawImageInRect(img, r);
  c.setFillColor(new Color("#0b1535", 0.42));
  c.fillRect(r);
  return c.getImage();
}
