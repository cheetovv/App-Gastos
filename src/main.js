// src/main.js

// ── IMPORTS ──────────────────────────────────────────────
import { crearTarjeta, obtenerTarjetas, actualizarTarjeta, borrarTarjeta } from "./services/tarjetas.js";
import { crearMovimiento, obtenerMovimientos, obtenerMovimientosDelMes, actualizarMovimiento, borrarMovimiento } from "./services/movimientos.js";
import { crearDeuda, obtenerDeudas, registrarPagoCuota } from "./services/deudas.js";
import { obtenerTraslados, crearTraslado } from "./services/traslados.js";
import { crearObjetoDeuda } from "./models/deuda.js";
import { crearObjetoTraslado } from "./models/traslado.js";
import { renderTarjetas, renderMovimientos, renderItemsTemporal, renderDeudas, renderTraslados } from "./ui/render.js";
import { calcularTotalesDelMes, formatearMonto } from "./utils/calculos.js";
import { auth, proveedorGoogle } from "./firebase-config.js";
import { signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";

// ── ESTADO EN MEMORIA ────────────────────────────────────
let itemsActuales = [];
let idTarjetaEnEdicion = null;
let idMovimientoEnEdicion = null;
let cantidadVisibleMovimientos = 3;
let cantidadVisibleDeudas = 3;
let cantidadVisibleTraslados = 3;

// ── REFERENCIAS AL DOM ───────────────────────────────────
// Tarjetas
const form = document.getElementById("form-tarjeta");
const listaTarjetas = document.getElementById("lista-tarjetas");

// Movimientos
const formMovimiento = document.getElementById("form-movimiento");
const listaMovimientos = document.getElementById("lista-movimientos");
const listaItemsTemp = document.getElementById("lista-items-temporal");
const totalTemp = document.getElementById("total-temporal");
const selectTarjeta = document.getElementById("tarjeta");
const btnVerMasMovimientos = document.getElementById("btn-ver-mas-movimientos");

// Resumen mensual
const selectorMes = document.getElementById("selector-mes");
const listaMes = document.getElementById("lista-movimientos-mes");
const totalIngresos = document.getElementById("total-ingresos");
const totalEgresos = document.getElementById("total-egresos");
const balanceMes = document.getElementById("balance-mes");

// Deudas
const formDeuda = document.getElementById("form-deuda");
const listaDeudas = document.getElementById("lista-deudas");
const selectTarjetaDeuda = document.getElementById("deuda-tarjeta");
const btnVerMasDeudas = document.getElementById("btn-ver-mas-deudas");

// Traslados
const formTraslado = document.getElementById("form-traslado");
const listaTraslados = document.getElementById("lista-traslados");
const btnVerMasTraslados = document.getElementById("btn-ver-mas-traslados");

// Auth
const btnLogin = document.getElementById("btn-login");
const btnLogout = document.getElementById("btn-logout");
const usuarioActual = document.getElementById("usuario-actual");


// FUNCIONES: MODO DE VISTA 


function determinarVistaInicial() {
  const esDesktop = window.matchMedia("(min-width: 768px)").matches;
  return esDesktop ? "resumen" : "completa";
}

document.body.dataset.vista = determinarVistaInicial();




// ── FUNCIONES: TARJETAS ──────────────────────────────────
async function mostrarTarjetas() {
  const tarjetas = await obtenerTarjetas();
  renderTarjetas(tarjetas, listaTarjetas);
  document.getElementById("tarjetas-scroll").innerHTML = tarjetas
    .map((t) => `<div class="tarjeta-mini">${t.alias}<br><small>${t.banco}</small></div>`)
    .join("");
}

async function cargarSelectTarjetas() {
  const tarjetas = await obtenerTarjetas();
  selectTarjeta.innerHTML = `<option value="">Sin tarjeta</option>`;
  tarjetas.forEach((tarjeta) => {
    const option = document.createElement("option");
    option.value = tarjeta.id;
    option.textContent = tarjeta.alias;
    selectTarjeta.appendChild(option);
  });
}

// ── FUNCIONES: MOVIMIENTOS ───────────────────────────────
async function mostrarMovimientos() {
  const movimientos = await obtenerMovimientos();
  renderMovimientos(movimientos.slice(0, cantidadVisibleMovimientos), listaMovimientos);
  actualizarBotonVerMas(btnVerMasMovimientos, movimientos.length, cantidadVisibleMovimientos);

  const hoy = new Date();
  const anioMes = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
  const delMes = movimientos.filter((m) => m.fecha.startsWith(anioMes));
  const { balance } = calcularTotalesDelMes(delMes);
  document.getElementById("balance-resumen").textContent = `$${formatearMonto(balance)}`;
}

// ── FUNCIONES: RESUMEN MENSUAL ───────────────────────────
async function mostrarResumenMes() {
  if (!selectorMes.value) return;

  const movimientos = await obtenerMovimientosDelMes(selectorMes.value);
  renderMovimientos(movimientos, listaMes);

  const { ingresos, egresos, balance } = calcularTotalesDelMes(movimientos);
  totalIngresos.textContent = ingresos;
  totalEgresos.textContent = egresos;
  balanceMes.textContent = balance;
}

// ── FUNCIONES: DEUDAS ────────────────────────────────────
async function mostrarDeudas() {
  const deudas = await obtenerDeudas();
  renderDeudas(deudas.slice(0, cantidadVisibleDeudas), listaDeudas);
  actualizarBotonVerMas(btnVerMasDeudas, deudas.length, cantidadVisibleDeudas);
}

async function cargarSelectTarjetaDeuda() {
  const tarjetas = await obtenerTarjetas();
  selectTarjetaDeuda.innerHTML = `<option value="">Sin tarjeta</option>`;
  tarjetas.forEach((tarjeta) => {
    const option = document.createElement("option");
    option.value = tarjeta.id;
    option.textContent = tarjeta.alias;
    selectTarjetaDeuda.appendChild(option);
  });
}

// ── FUNCIONES: TRASLADOS ─────────────────────────────────
async function mostrarTraslados() {
  const traslados = await obtenerTraslados();
  renderTraslados(traslados.slice(0, cantidadVisibleTraslados), listaTraslados);
  actualizarBotonVerMas(btnVerMasTraslados, traslados.length, cantidadVisibleTraslados);
}

async function cargarSelectsTraslado() {
  const tarjetas = await obtenerTarjetas();
  const opciones = tarjetas.map((t) => `<option value="${t.alias}">${t.alias}</option>`).join("");
  document.getElementById("cuenta-origen").innerHTML = opciones;
  document.getElementById("cuenta-destino").innerHTML = opciones;
}

// ── FUNCIONES: COMPARTIDAS
function actualizarBotonVerMas(boton, totalElementos, cantidadVisible) {
  if (totalElementos <= 3) {
    boton.style.display = "none";
    return;
  }
  boton.style.display = "inline";
  boton.textContent = totalElementos > cantidadVisible ? "Ver más" : "Ver menos";
}


// ── LISTENERS: TARJETAS ──────────────────────────────────
listaTarjetas.addEventListener("click", async (evento) => {
  const boton = evento.target;
  const id = boton.dataset.id;

  if (boton.dataset.accion === "borrar") {
    await borrarTarjeta(id);
    mostrarTarjetas();
  }

  if (boton.dataset.accion === "editar") {
    const tarjetas = await obtenerTarjetas();
    const tarjeta = tarjetas.find((t) => t.id === id);

    document.getElementById("alias").value = tarjeta.alias;
    document.getElementById("banco").value = tarjeta.banco;
    document.getElementById("cupo").value = tarjeta.cupo ?? "";

    idTarjetaEnEdicion = id;
  }
});

form.addEventListener("submit", async (evento) => {
  evento.preventDefault();

  const datosTarjeta = {
    alias: document.getElementById("alias").value,
    banco: document.getElementById("banco").value,
    cupo: Number(document.getElementById("cupo").value) || null
  };

  if (idTarjetaEnEdicion) {
    await actualizarTarjeta(idTarjetaEnEdicion, datosTarjeta);
    idTarjetaEnEdicion = null;
  } else {
    await crearTarjeta(datosTarjeta);
  }

  form.reset();
  mostrarTarjetas();
});

// ── LISTENERS: MOVIMIENTOS ───────────────────────────────
document.getElementById("btn-agregar-item").addEventListener("click", () => {
  const nombre = document.getElementById("item-nombre").value;
  const precio = Number(document.getElementById("item-precio").value);

  if (!nombre || !precio) return;

  itemsActuales.push({ nombre, precio });
  renderItemsTemporal(itemsActuales, listaItemsTemp, totalTemp);

  document.getElementById("item-nombre").value = "";
  document.getElementById("item-precio").value = "";
});

btnVerMasMovimientos.addEventListener("click", () => {
  cantidadVisibleMovimientos = btnVerMasMovimientos.textContent === "Ver más"
    ? cantidadVisibleMovimientos + 3
    : 3;
  mostrarMovimientos();
});

listaItemsTemp.addEventListener("click", (evento) => {
  if (evento.target.dataset.indice !== undefined) {
    const indice = Number(evento.target.dataset.indice);
    itemsActuales.splice(indice, 1);
    renderItemsTemporal(itemsActuales, listaItemsTemp, totalTemp);
  }
});

formMovimiento.addEventListener("submit", async (evento) => {
  evento.preventDefault();

  const montoManual = Number(document.getElementById("monto-manual").value);
  const hayItemsDelCarrito = itemsActuales.length > 0;

  const itemsFinal = hayItemsDelCarrito
    ? itemsActuales
    : [{ nombre: document.getElementById("categoria").value, precio: montoManual }];

  const datosMovimiento = {
    tipo: document.getElementById("tipo").value,
    categoria: document.getElementById("categoria").value,
    fecha: document.getElementById("fecha").value,
    descripcion: document.getElementById("descripcion").value,
    tarjetaId: selectTarjeta.value || null,
    items: itemsFinal,
    monto: itemsFinal.reduce((suma, item) => suma + item.precio, 0)
  };

  if (idMovimientoEnEdicion) {
    await actualizarMovimiento(idMovimientoEnEdicion, datosMovimiento);
    idMovimientoEnEdicion = null;
  } else {
    await crearMovimiento(datosMovimiento);
  }

  formMovimiento.reset();
  itemsActuales = [];
  renderItemsTemporal(itemsActuales, listaItemsTemp, totalTemp);
  mostrarMovimientos();
});

listaMovimientos.addEventListener("click", async (evento) => {
  const boton = evento.target;
  const id = boton.dataset.id;

  if (boton.dataset.accion === "borrar") {
    await borrarMovimiento(id);
    mostrarMovimientos();
  }

  if (boton.dataset.accion === "editar") {
    const movimientos = await obtenerMovimientos();
    const mov = movimientos.find((m) => m.id === id);

    document.getElementById("tipo").value = mov.tipo;
    document.getElementById("categoria").value = mov.categoria;
    document.getElementById("fecha").value = mov.fecha;
    document.getElementById("descripcion").value = mov.descripcion ?? "";
    selectTarjeta.value = mov.tarjetaId ?? "";
    document.getElementById("monto-manual").value = mov.items.length ? "" : mov.monto;

    itemsActuales = [...mov.items];
    renderItemsTemporal(itemsActuales, listaItemsTemp, totalTemp);

    idMovimientoEnEdicion = id;
    document.getElementById("panel-form-movimiento").classList.add("abierto");
  }
});

// ── LISTENERS: RESUMEN MENSUAL ───────────────────────────
selectorMes.addEventListener("change", mostrarResumenMes);

// ── LISTENERS: DEUDAS ─────────────────────────────────────
formDeuda.addEventListener("submit", async (evento) => {
  evento.preventDefault();

  const nuevaDeuda = crearObjetoDeuda({
    descripcion: document.getElementById("deuda-descripcion").value,
    tipo: document.getElementById("deuda-tipo").value,
    acreedor: document.getElementById("deuda-acreedor").value,
    tarjetaId: selectTarjetaDeuda.value,
    montoTotal: Number(document.getElementById("deuda-monto-total").value),
    numeroCuotas: Number(document.getElementById("deuda-numero-cuotas").value),
    tasaInteres: Number(document.getElementById("deuda-tasa-interes").value) || null,
    fechaInicio: document.getElementById("deuda-fecha-inicio").value,
    diaPago: Number(document.getElementById("deuda-dia-pago").value) || null
  });

  await crearDeuda(nuevaDeuda);
  formDeuda.reset();
  mostrarDeudas();
});

btnVerMasDeudas.addEventListener("click", () => {
  cantidadVisibleDeudas = btnVerMasDeudas.textContent === "Ver más"
    ? cantidadVisibleDeudas + 3
    : 3;
  mostrarDeudas();
});

listaDeudas.addEventListener("click", async (evento) => {
  const boton = evento.target;

  if (boton.dataset.accion === "pagar-cuota") {
    const id = boton.dataset.id;
    const deudas = await obtenerDeudas();
    const deuda = deudas.find((d) => d.id === id);

    await crearMovimiento({
      tipo: "egreso",
      categoria: "pago de deuda",
      fecha: new Date().toISOString().slice(0, 10),
      descripcion: `Cuota ${deuda.cuotasPagadas + 1}/${deuda.numeroCuotas} - ${deuda.descripcion}`,
      tarjetaId: deuda.tarjetaId,
      items: [{ nombre: deuda.descripcion, precio: deuda.valorCuota }],
      monto: deuda.valorCuota
    });

    await registrarPagoCuota(id, deuda.cuotasPagadas);

    mostrarDeudas();
    mostrarMovimientos();
  }
});

// ── LISTENERS: TRASLADOS ─────────────────────────────────
formTraslado.addEventListener("submit", async (evento) => {
  evento.preventDefault();

  const nuevoTraslado = crearObjetoTraslado({
    cuentaOrigen: document.getElementById("cuenta-origen").value,
    cuentaDestino: document.getElementById("cuenta-destino").value,
    monto: Number(document.getElementById("monto-traslado").value),
    fecha: document.getElementById("fecha-traslado").value,
    nota: document.getElementById("nota-traslado").value
  });

  await crearTraslado(nuevoTraslado);
  formTraslado.reset();
  mostrarTraslados();
});

btnVerMasTraslados.addEventListener("click", () => {
  cantidadVisibleTraslados = btnVerMasTraslados.textContent === "Ver más"
    ? cantidadVisibleTraslados + 3
    : 3;
  mostrarTraslados();
});

// ── LISTENERS: AUTH ───────────────────────────────────────
btnLogin.addEventListener("click", async () => {
  await signInWithPopup(auth, proveedorGoogle);
});

btnLogout.addEventListener("click", async () => {
  await signOut(auth);
});

//LISTENER MODO DE VISTA

document.getElementById("toggle-vista").addEventListener("click", () => {
  const actual = document.body.dataset.vista;
  document.body.dataset.vista = actual === "completa" ? "resumen" : "completa";
}); 

// ── LISTENERS: PANELES (vista resumen) ───────────────────
document.querySelectorAll("[data-abrir-panel]").forEach((boton) => {
  boton.addEventListener("click", () => {
    document.getElementById(boton.dataset.abrirPanel).classList.add("abierto");
  });
});

document.querySelectorAll(".btn-cerrar-panel").forEach((boton) => {
  boton.addEventListener("click", () => {
    const panel = boton.closest(".panel-formulario");
    panel.classList.remove("abierto");
    panel.querySelector("form").reset();
    idTarjetaEnEdicion = null;
    idMovimientoEnEdicion = null;
    itemsActuales = [];
    renderItemsTemporal(itemsActuales, listaItemsTemp, totalTemp);
  });
});

document.querySelectorAll(".panel-formulario form").forEach((f) => {
  f.addEventListener("submit", () => {
    f.closest(".panel-formulario").classList.remove("abierto");
  });
});

// ── GASTO RÁPIDO ─────────────────────────────────────────
const btnGastoRapido = document.getElementById("btn-gasto-rapido");
const panelRapido = document.getElementById("panel-gasto-rapido");
const formRapido = document.getElementById("form-gasto-rapido");
const rapidoMonto = document.getElementById("rapido-monto");
const rapidoCategoria = document.getElementById("rapido-categoria");
const rapidoTarjeta = document.getElementById("rapido-tarjeta");
const rapidoNota = document.getElementById("rapido-nota");
const rapidoChips = document.getElementById("rapido-chips");
const aviso = document.getElementById("aviso");

const CLAVE_CATEGORIAS = "gastoRapido.categorias";
const CLAVE_TARJETA = "gastoRapido.tarjeta";

function fechaDeHoy() {
  const hoy = new Date();
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
}

function categoriasRecientes() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_CATEGORIAS)) || [];
  } catch {
    return [];
  }
}

function recordarCategoria(categoria) {
  const lista = [categoria, ...categoriasRecientes().filter((c) => c.toLowerCase() !== categoria.toLowerCase())];
  localStorage.setItem(CLAVE_CATEGORIAS, JSON.stringify(lista.slice(0, 6)));
}

function pintarChips() {
  rapidoChips.innerHTML = "";
  categoriasRecientes().forEach((categoria) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.textContent = categoria;
    chip.classList.toggle("activo", categoria === rapidoCategoria.value);
    chip.addEventListener("click", () => {
      rapidoCategoria.value = categoria;
      pintarChips();
    });
    rapidoChips.appendChild(chip);
  });
}

function cargarSelectRapido() {
  // Copia las opciones del formulario completo y deja elegida la última tarjeta usada.
  rapidoTarjeta.innerHTML = selectTarjeta.innerHTML;
  const ultima = localStorage.getItem(CLAVE_TARJETA);
  if (ultima !== null && [...rapidoTarjeta.options].some((o) => o.value === ultima)) {
    rapidoTarjeta.value = ultima;
  }
}

function abrirGastoRapido() {
  if (!auth.currentUser) return;
  formRapido.reset();
  rapidoCategoria.value = categoriasRecientes()[0] || "";
  cargarSelectRapido();
  pintarChips();
  panelRapido.classList.add("abierto");
  rapidoMonto.focus();
}

function cerrarGastoRapido() {
  panelRapido.classList.remove("abierto");
}

function mostrarAviso(texto) {
  aviso.textContent = texto;
  aviso.hidden = false;
  clearTimeout(mostrarAviso.temporizador);
  mostrarAviso.temporizador = setTimeout(() => (aviso.hidden = true), 2500);
}

btnGastoRapido.addEventListener("click", abrirGastoRapido);
document.getElementById("rapido-cancelar").addEventListener("click", cerrarGastoRapido);
panelRapido.addEventListener("click", (evento) => {
  if (evento.target === panelRapido) cerrarGastoRapido();
});
document.addEventListener("keydown", (evento) => {
  if (evento.key === "Escape") cerrarGastoRapido();
});
rapidoCategoria.addEventListener("input", pintarChips);

formRapido.addEventListener("submit", (evento) => {
  evento.preventDefault();
  const monto = Number(rapidoMonto.value);
  const categoria = rapidoCategoria.value.trim();
  if (!(monto > 0) || !categoria) return;

  const datosMovimiento = {
    tipo: "egreso",
    categoria,
    fecha: fechaDeHoy(),
    descripcion: rapidoNota.value.trim(),
    tarjetaId: rapidoTarjeta.value || null,
    items: [{ nombre: categoria, precio: monto }],
    monto
  };

  recordarCategoria(categoria);
  localStorage.setItem(CLAVE_TARJETA, rapidoTarjeta.value);
  cerrarGastoRapido();

  // No se espera la confirmación del servidor: sin conexión, Firestore guarda el gasto
  // en la caché local y lo sube después, así el panel no se queda colgado.
  crearMovimiento(datosMovimiento).catch((error) => {
    console.error(error);
    mostrarAviso("No se pudo guardar el gasto");
  });
  mostrarAviso(navigator.onLine ? `Gasto de $${formatearMonto(monto)} guardado` : "Guardado sin conexión; se sincroniza después");
  setTimeout(mostrarMovimientos, 300);
});

// ── PWA ──────────────────────────────────────────────────
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
  });
}

// ── ARRANQUE ──────────────────────────────────────────────
onAuthStateChanged(auth, async (usuario) => {
  btnGastoRapido.hidden = !usuario;
  if (usuario) {
    // Atajo del ícono de la app (?accion=gasto): abre el gasto rápido directamente.
    const parametros = new URLSearchParams(location.search);
    if (parametros.get("accion") === "gasto") {
      history.replaceState(null, "", location.pathname);
      await cargarSelectTarjetas();
      abrirGastoRapido();
    }

    usuarioActual.textContent = `Sesión iniciada como: ${usuario.email}`;
    btnLogin.style.display = "none";
    btnLogout.style.display = "inline";

    mostrarTarjetas();
    cargarSelectTarjetas();
    mostrarMovimientos();
    cargarSelectTarjetaDeuda();
    mostrarDeudas();
    mostrarTraslados();
    cargarSelectsTraslado();
    
  } else {
    usuarioActual.textContent = "No has iniciado sesión";
    btnLogin.style.display = "inline";
    btnLogout.style.display = "none";
  }
});