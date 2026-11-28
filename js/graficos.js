const graficos = {};
function colores() {
  const css = getComputedStyle(document.documentElement);
  return { acento: css.getPropertyValue("--acento").trim(), suave: css.getPropertyValue("--suave").trim() };
}
function dibujar(id, config) {
  graficos[id]?.destroy();
  Chart.defaults.color = colores().suave;
  graficos[id] = new Chart(document.getElementById(id), config);
}
function graficoDias(filas, tendencia) {
  const c = colores();
  const n = filas.length;
  const ventas = filas.map((f) => f.ventas);
  const sd = desvio(ventas);
  const nulos = (k) => Array(k).fill(null);

  // etiquetas de los próximos 30 días (dd/mm)
  const ultima = new Date(filas[n - 1].fecha + "T12:00:00");
  const futuras = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(ultima);
    d.setDate(d.getDate() + i + 1);
    const iso = d.toISOString();
    return iso.slice(8, 10) + "/" + iso.slice(5, 7);
  });

  // pronóstico: x = n, n+1, ... n+29 sobre la recta
  const futuro = Array.from({ length: 30 }, (_, i) => tendencia.en(n + i));
  const empalme = tendencia.en(n - 1); // para que la línea punteada arranque pegada a los datos

  dibujar("g-dias", {
    type: "line",
    data: {
      labels: [...filas.map((f) => f.fecha.slice(8, 10) + "/" + f.fecha.slice(5, 7)), ...futuras],
      datasets: [
        { label: "Ventas del día", data: [...ventas, ...nulos(30)], borderColor: c.acento, pointRadius: 0, tension: 0.25 },
        { label: "Tendencia", data: [...filas.map((_, i) => tendencia.en(i)), ...nulos(30)], borderColor: c.suave, borderDash: [6, 4], pointRadius: 0 },
        { label: "Pronóstico 30 días", data: [...nulos(n - 1), empalme, ...futuro], borderColor: c.acento, borderDash: [2, 4], pointRadius: 0 },
        { label: "Rango ±1 desvío", data: [...nulos(n - 1), empalme + sd, ...futuro.map((v) => v + sd)], borderWidth: 0, pointRadius: 0, fill: false },
        { label: "Mínimo", data: [...nulos(n - 1), Math.max(0, empalme - sd), ...futuro.map((v) => Math.max(0, v - sd))], borderWidth: 0, pointRadius: 0, fill: "-1", backgroundColor: c.acento + "22" },
      ],
    },
    options: {
      interaction: { mode: "index", intersect: false },
      plugins: { legend: { labels: { filter: (item) => item.text !== "Mínimo" } } },
      scales: { y: { ticks: { callback: (v) => pesos(v) } } },
    },
  });
}
function graficoBarras(id, etiquetas, valores, horizontal = false) {
  dibujar(id, {
    type: "bar",
    data: { labels: etiquetas, datasets: [{ data: valores, backgroundColor: colores().acento, borderRadius: 6 }] },
    options: {
      indexAxis: horizontal ? "y" : "x",
      plugins: { legend: { display: false } },
      scales: { [horizontal ? "x" : "y"]: { ticks: { callback: (v) => pesos(v) } } },
    },
  });
}

function graficoTorta(id, etiquetas, valores) {
  const paleta = ["#0f766e", "#2563eb", "#d97706", "#7c3aed", "#db2777", "#64748b"];
  const papel = getComputedStyle(document.documentElement).getPropertyValue("--papel").trim();
  dibujar(id, {
    type: "doughnut",
    data: { labels: etiquetas, datasets: [{ data: valores, backgroundColor: paleta.slice(0, valores.length), borderColor: papel, borderWidth: 2 }] },
    options: {
      plugins: {
        legend: { position: "bottom" },
        tooltip: { callbacks: { label: (c) => ` ${c.label}: ${pesos(c.parsed)}` } },
      },
    },
  });
}