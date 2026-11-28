const $ = (s) => document.querySelector(s);
const sumarDias = (fecha, n) => {
  const d = new Date(fecha + "T12:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};
$("#login").addEventListener("submit", async (e) => {
  e.preventDefault();
  const { error } = await db.auth.signInWithPassword({
    email: $("#email").value,
    password: $("#clave").value,
  });
  $("#error-login").textContent = error ? "Email o clave incorrectos" : "";
});
$("#btn-salir").addEventListener("click", () => db.auth.signOut());
db.auth.onAuthStateChange((evento, sesion) => {
  $("#login").hidden = !!sesion;
  $("#tablero").hidden = !sesion;
  $("#btn-salir").hidden = !sesion;
  if (sesion && !$("#hasta").value) setTimeout(iniciar, 0);
});
async function iniciar() {
  const { data } = await db
    .from("ventas")
    .select("fecha")
    .order("fecha", { ascending: false })
    .limit(1);
  const ultima = data?.[0]?.fecha;
  if (!ultima) return;
  $("#hasta").value = ultima;
  $("#desde").value = sumarDias(ultima, -89);
  cargar();
}
$("#desde").addEventListener("change", cargar);
$("#hasta").addEventListener("change", cargar);
$("#btn-informe").addEventListener("click", () => window.print());
$("#btn-tema").addEventListener("click", () => {
  const raiz = document.documentElement;
  raiz.dataset.tema = raiz.dataset.tema === "oscuro" ? "claro" : "oscuro";
  if (!$("#tablero").hidden) cargar();
});

async function cargar() {
  const desde = $("#desde").value,
    hasta = $("#hasta").value;
  if (!desde || !hasta || desde > hasta) return;
  const dias = Math.round((new Date(hasta) - new Date(desde)) / 864e5) + 1;
  const [r1, r2, r3, r4, r5, r6] = await Promise.all([
    db.rpc("ventas_diarias", { desde, hasta }),
    db.rpc("top_productos", { desde, hasta, limite: 10 }),
    db.rpc("por_dia_semana", { desde, hasta }),
    db.rpc("ventas_diarias", {
      desde: sumarDias(desde, -dias),
      hasta: sumarDias(desde, -1),
    }),
    db.rpc("abc_productos", { desde, hasta }),
    db.rpc("por_medio_pago", { desde, hasta }),
  ]);
  const error =
    r1.error || r2.error || r3.error || r4.error || r5.error || r6.error;
  if (error) return alert("No se pudieron cargar los datos: " + error.message);
  if (!r1.data.length) return alert("No hay ventas en ese rango.");
  const diarias = r1.data.map((f) => ({
    ...f,
    ventas: Number(f.ventas),
    ganancia: Number(f.ganancia),
  }));
  const ventas = diarias.map((f) => f.ventas);
  const total = ventas.reduce((a, b) => a + b, 0);
  const tickets = diarias.reduce((a, f) => a + Number(f.tickets), 0);
  const ganancia = diarias.reduce((a, f) => a + f.ganancia, 0);
  const anterior = r4.data.reduce((a, f) => a + Number(f.ventas), 0);
  const tendencia = regresion(ventas);
  const pagos = r6.data.map((p) => ({
    medio: p.medio,
    ventas: Number(p.ventas),
  }));
  const totalPagos = pagos.reduce((a, p) => a + p.ventas, 0);
  const electronico = pagos
    .filter((p) => !/efectivo/i.test(p.medio))
    .reduce((a, p) => a + p.ventas, 0);
  const pctElectronico =
    ((electronico / totalPagos) * 100).toFixed(1).replace(".", ",") + "%";
  const kpi = (titulo, valor, detalle, clase = "") =>
    `<div class="kpi"><span>${titulo}</span><b>${valor}</b><small class="${clase}">${detalle}</small></div>`;
  const cambio = anterior ? ((total - anterior) / anterior) * 100 : 0;
  $("#kpis").innerHTML =
    kpi(
      "Ventas",
      pesos(total),
      anterior
        ? porciento(cambio) + " vs. período anterior"
        : "sin período anterior",
      cambio >= 0 ? "sube" : "baja",
    ) +
    kpi(
      "Ganancia",
      pesos(ganancia),
      "margen " + ((ganancia / total) * 100).toFixed(1).replace(".", ",") + "%",
    ) +
    kpi(
      "Ticket promedio",
      pesos(total / tickets),
      tickets.toLocaleString("es-AR") + " tickets",
    ) +
    kpi(
      "Venta diaria",
      pesos(media(ventas)),
      "mediana " +
        pesos(mediana(ventas)) +
        " · desvío " +
        pesos(desvio(ventas)),
    ) +
    graficoTorta(
      "g-pago",
      pagos.map((p) => p.medio),
      pagos.map((p) => p.ventas),
    );
  graficoDias(diarias, tendencia);
  graficoBarras(
    "g-top",
    r2.data.map((p) => p.producto),
    r2.data.map((p) => Number(p.ventas)),
    true,
  );
  graficoBarras(
    "g-semana",
    r3.data.map((d) => d.nombre.slice(0, 3)),
    r3.data.map((d) => Number(d.promedio)),
  );
  hallazgos({
    diarias,
    ventas,
    total,
    tendencia,
    top: r2.data,
    semana: r3.data,
  });

  analisisABC(r5.data);
  graficoTorta("g-pago", pagos.map((p) => p.medio), pagos.map((p) => p.ventas));
}

function hallazgos({ diarias, ventas, total, tendencia, top, semana }) {
  const lista = [];
  const record = diarias.reduce((a, b) => (b.ventas > a.ventas ? b : a));
  lista.push(
    `El mejor día fue el ${record.fecha.split("-").reverse().join("/")}, con ${pesos(record.ventas)}.`,
  );
  const orden = [...semana].sort((a, b) => b.promedio - a.promedio);
  const mejor = orden[0],
    peor = orden[orden.length - 1];
  const dif = ((mejor.promedio - peor.promedio) / peor.promedio) * 100;
  const plural = (d) => (d.endsWith("s") ? d : d + "s").toLowerCase();
  lista.push(
    `Los ${plural(mejor.nombre)} se vende en promedio ${dif.toFixed(0)}% más que los ${plural(peor.nombre)}: conviene reforzar la atención ese día.`,
  );
  const estrella = top[0];
  lista.push(
    `${estrella.producto} es el producto que más vende: ${pesos(estrella.ventas)}, el ${((estrella.ventas / total) * 100).toFixed(1).replace(".", ",")}% del total.`,
  );
  const masGana = [...top].sort((a, b) => b.ganancia - a.ganancia)[0];
  if (masGana.producto !== estrella.producto)
    lista.push(
      `Pero el que más ganancia deja entre los 10 primeros es ${masGana.producto} (${pesos(masGana.ganancia)}).`,
    );
  const porMes = ((tendencia.pendiente * 30) / media(ventas)) * 100;
  const fuerza =
    tendencia.r2 < 0.2
      ? "débil (los días varían mucho y la recta explica poco)"
      : tendencia.r2 < 0.5
        ? "moderada"
        : "clara";
  lista.push(
    `Tendencia: las ventas ${porMes >= 0 ? "suben" : "bajan"} cerca de ${Math.abs(porMes).toFixed(1).replace(".", ",")}% por mes. Es una tendencia ${fuerza}, con r² = ${tendencia.r2.toFixed(2)}.`,
  );
  const cv = (desvio(ventas) / media(ventas)) * 100;
  lista.push(
    `La venta diaria varía bastante: el desvío es el ${cv.toFixed(0)}% del promedio, sobre todo por la diferencia entre días de semana.`,
  );
  $("#hallazgos").replaceChildren(
    ...lista.map((t) =>
      Object.assign(document.createElement("li"), { textContent: t }),
    ),
  );

  const proximos = Array.from({ length: 30 }, (_, i) =>
    tendencia.en(ventas.length + i),
  ).reduce((a, b) => a + b, 0);
  lista.push(
    `Si la tendencia se mantiene, en los próximos 30 días se venderían unos ${pesos(proximos)}. Es una estimación con un margen amplio, no una promesa.`,
  );
}

function analisisABC(filas) {
  const total = filas.reduce((a, f) => a + Number(f.ventas), 0);
  const nombres = { A: "Clase A", B: "Clase B", C: "Clase C" };
  const detalle = {
    A: "sostienen el negocio",
    B: "aportan en el medio",
    C: "mucho catálogo, poca venta",
  };
  $("#abc").innerHTML = ["A", "B", "C"]
    .map((k) => {
      const grupo = filas.filter((f) => f.clase === k);
      const venta = grupo.reduce((a, f) => a + Number(f.ventas), 0);
      const pct = ((venta / total) * 100).toFixed(1).replace(".", ",");
      return `<div class="kpi"><span>${nombres[k]}</span><b>${grupo.length} productos</b><small>${pct}% de las ventas · ${detalle[k]}</small></div>`;
    })
    .join("");
  const cantA = filas.filter((f) => f.clase === "A").length;
  $("#abc-texto").textContent =
    `Solo ${cantA} de ${filas.length} productos (${((cantA / filas.length) * 100).toFixed(0)}%) generan alrededor del 80% de las ventas.`;
}
