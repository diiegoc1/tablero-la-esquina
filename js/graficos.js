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
  dibujar("g-dias", {
    type: "line",
    data: {
      labels: filas.map((f) => f.fecha.slice(8, 10) + "/" + f.fecha.slice(5, 7)),
      datasets: [
        { label: "Ventas del día", data: filas.map((f) => f.ventas), borderColor: c.acento, pointRadius: 0, tension: 0.25 },
        { label: "Tendencia", data: filas.map((_, i) => tendencia.en(i)), borderColor: c.suave, borderDash: [6, 4], pointRadius: 0 },
      ],
    },
    options: {
      interaction: { mode: "index", intersect: false },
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