const media = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
function mediana(xs) {
  const o = [...xs].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
}
function desvio(xs) {
  const m = media(xs);
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
}
// Regresión lineal por mínimos cuadrados con x = 0, 1, 2, ... (los días)
function regresion(ys) {
  const n = ys.length;
  const mx = (n - 1) / 2;
  const my = media(ys);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (i - mx) * (ys[i] - my);
    sxx += (i - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  const pendiente = sxy / sxx;
  const ordenada = my - pendiente * mx;
  const r2 = syy ? (sxy * sxy) / (sxx * syy) : 0;
  return { pendiente, ordenada, r2, en: (x) => ordenada + pendiente * x };
}
const pesos = (n) => "$ " + Math.round(n).toLocaleString("es-AR");
const porciento = (n) => (n > 0 ? "+" : "") + n.toFixed(1).replace(".", ",") + "%";